import "server-only";

import { ALERT_CONFIG } from "@/lib/overlay-config";

type FollowEvent = {
  displayName: string;
  receivedAt: string;
  userId: string;
};

type OverlayEvent = {
  followerName: string;
  receivedAt: string;
  type: "follow";
  userId: string;
};

type RelayStatus = {
  activeSubscribers: number;
  lastError: string | null;
  lastKeepaliveAt: string | null;
  lastNotificationAt: string | null;
  sessionId: string | null;
  socketState: "connecting" | "connected" | "disconnected";
  subscriptionId: string | null;
};

type TwitchSessionWelcomeMessage = {
  metadata: {
    message_type: "session_welcome";
  };
  payload: {
    session: {
      id: string;
      keepalive_timeout_seconds?: number;
      reconnect_url: string | null;
      status: string;
    };
  };
};

type TwitchKeepaliveMessage = {
  metadata: {
    message_type: "session_keepalive";
  };
  payload: Record<string, never>;
};

type TwitchReconnectMessage = {
  metadata: {
    message_type: "session_reconnect";
  };
  payload: {
    session: {
      id: string;
      reconnect_url: string;
      status: string;
    };
  };
};

type TwitchRevocationMessage = {
  metadata: {
    message_type: "revocation";
  };
  payload: {
    subscription: {
      id: string;
      status: string;
      type: string;
    };
  };
};

type TwitchNotificationMessage = {
  metadata: {
    message_type: "notification";
  };
  payload: {
    event: {
      followed_at: string;
      user_id: string;
      user_login: string;
      user_name: string;
    };
    subscription: {
      id: string;
      type: string;
    };
  };
};

type TwitchMessage =
  | TwitchKeepaliveMessage
  | TwitchNotificationMessage
  | TwitchReconnectMessage
  | TwitchRevocationMessage
  | TwitchSessionWelcomeMessage;

type Listener = (event: OverlayEvent) => void;

const TWITCH_SOCKET_URL =
  "wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30";

declare global {
  var __twitchEventSubService: TwitchEventSubService | undefined;
}

function getRequiredEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required Twitch environment variable: ${name}`);
  }

  return value;
}

function safeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function toOverlayEvent(event: FollowEvent): OverlayEvent {
  return {
    followerName: event.displayName,
    receivedAt: event.receivedAt,
    type: "follow",
    userId: event.userId,
  };
}

class TwitchEventSubService {
  private accessToken = process.env.TWITCH_USER_ACCESS_TOKEN ?? null;
  private readonly broadcasterUserId =
    process.env.TWITCH_BROADCASTER_USER_ID ?? null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private socket: WebSocket | null = null;
  private socketUrl = TWITCH_SOCKET_URL;
  private readonly listeners = new Set<Listener>();
  private readonly moderatorUserId =
    process.env.TWITCH_MODERATOR_USER_ID ??
    process.env.TWITCH_BROADCASTER_USER_ID ??
    null;
  private readonly status: RelayStatus = {
    activeSubscribers: 0,
    lastError: null,
    lastKeepaliveAt: null,
    lastNotificationAt: null,
    sessionId: null,
    socketState: "disconnected",
    subscriptionId: null,
  };
  private started = false;
  private subscriptionRequestInFlight = false;

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    this.status.activeSubscribers = this.listeners.size;

    void this.ensureStarted();

    return () => {
      this.listeners.delete(listener);
      this.status.activeSubscribers = this.listeners.size;
    };
  }

  getStatus() {
    return {
      ...this.status,
      configured: Boolean(
        process.env.TWITCH_CLIENT_ID &&
          this.broadcasterUserId &&
          this.moderatorUserId &&
          this.accessToken,
      ),
      broadcasterUserId: this.broadcasterUserId,
      moderatorUserId: this.moderatorUserId,
      socketUrl: this.socketUrl,
    };
  }

  async ensureStarted() {
    if (this.started) {
      return;
    }

    this.started = true;

    try {
      this.validateEnv();
      this.connect();
    } catch (error) {
      this.started = false;
      this.status.lastError = safeErrorMessage(error);
    }
  }

  emitDebugFollow(displayName: string) {
    const event = toOverlayEvent({
      displayName,
      receivedAt: new Date().toISOString(),
      userId: `debug-${displayName.toLowerCase().replaceAll(/\s+/g, "-")}`,
    });

    this.status.lastNotificationAt = event.receivedAt;
    this.listeners.forEach((listener) => {
      listener(event);
    });
  }

  private validateEnv() {
    getRequiredEnv("TWITCH_CLIENT_ID");
    getRequiredEnv("TWITCH_BROADCASTER_USER_ID");
    getRequiredEnv("TWITCH_USER_ACCESS_TOKEN");
  }

  private connect() {
    this.clearReconnectTimer();
    this.disposeSocket();
    this.status.socketState = "connecting";
    this.socket = new WebSocket(this.socketUrl);
    this.socket.addEventListener("open", this.handleOpen);
    this.socket.addEventListener("message", this.handleMessage);
    this.socket.addEventListener("close", this.handleClose);
    this.socket.addEventListener("error", this.handleError);
  }

  private readonly handleOpen = () => {
    this.status.lastError = null;
  };

  private readonly handleMessage = async (event: MessageEvent<string>) => {
    const message = JSON.parse(event.data) as TwitchMessage;

    switch (message.metadata.message_type) {
      case "session_welcome": {
        const welcome = message as TwitchSessionWelcomeMessage;
        this.status.socketState = "connected";
        this.status.sessionId = welcome.payload.session.id;
        this.socketUrl = TWITCH_SOCKET_URL;
        await this.ensureFollowSubscription(welcome.payload.session.id);
        return;
      }
      case "session_keepalive":
        this.status.lastKeepaliveAt = new Date().toISOString();
        return;
      case "session_reconnect": {
        const reconnect = message as TwitchReconnectMessage;
        this.socketUrl = reconnect.payload.session.reconnect_url;
        this.connect();
        return;
      }
      case "revocation": {
        const revocation = message as TwitchRevocationMessage;
        this.status.subscriptionId = null;
        this.status.lastError = `Subscription revoked: ${revocation.payload.subscription.status}`;
        return;
      }
      case "notification": {
        const notification = message as TwitchNotificationMessage;

        if (notification.payload.subscription.type !== "channel.follow") {
          return;
        }

        this.status.lastNotificationAt = new Date().toISOString();
        this.listeners.forEach((listener) => {
          listener(
            toOverlayEvent({
              displayName: notification.payload.event.user_name,
              receivedAt: notification.payload.event.followed_at,
              userId: notification.payload.event.user_id,
            }),
          );
        });
        return;
      }
      default:
        return;
    }
  };

  private readonly handleClose = () => {
    this.status.socketState = "disconnected";
    this.scheduleReconnect();
  };

  private readonly handleError = () => {
    this.status.lastError = "Twitch EventSub socket error";
  };

  private async ensureFollowSubscription(sessionId: string) {
    if (this.subscriptionRequestInFlight || this.status.subscriptionId) {
      return;
    }

    this.subscriptionRequestInFlight = true;

    try {
      const clientId = getRequiredEnv("TWITCH_CLIENT_ID");
      const accessToken = getRequiredEnv("TWITCH_USER_ACCESS_TOKEN");
      const broadcasterUserId = getRequiredEnv("TWITCH_BROADCASTER_USER_ID");
      const moderatorUserId =
        this.moderatorUserId ?? getRequiredEnv("TWITCH_BROADCASTER_USER_ID");

      const response = await fetch(
        "https://api.twitch.tv/helix/eventsub/subscriptions",
        {
          body: JSON.stringify({
            condition: {
              broadcaster_user_id: broadcasterUserId,
              moderator_user_id: moderatorUserId,
            },
            transport: {
              method: "websocket",
              session_id: sessionId,
            },
            type: "channel.follow",
            version: "2",
          }),
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Client-Id": clientId,
            "Content-Type": "application/json",
          },
          method: "POST",
        },
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(
          `EventSub subscription failed: ${response.status} ${body}`,
        );
      }

      const payload = (await response.json()) as {
        data?: Array<{
          id: string;
        }>;
      };

      this.status.subscriptionId = payload.data?.[0]?.id ?? null;
      this.status.lastError = null;
    } catch (error) {
      this.status.lastError = safeErrorMessage(error);
      this.scheduleReconnect();
    } finally {
      this.subscriptionRequestInFlight = false;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) {
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, ALERT_CONFIG.reconnectDelayMs);
  }

  private clearReconnectTimer() {
    if (!this.reconnectTimer) {
      return;
    }

    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private disposeSocket() {
    if (!this.socket) {
      return;
    }

    this.socket.removeEventListener("open", this.handleOpen);
    this.socket.removeEventListener("message", this.handleMessage);
    this.socket.removeEventListener("close", this.handleClose);
    this.socket.removeEventListener("error", this.handleError);
    this.socket.close();
    this.socket = null;
  }
}

export function getTwitchEventSubService() {
  if (!globalThis.__twitchEventSubService) {
    globalThis.__twitchEventSubService = new TwitchEventSubService();
  }

  return globalThis.__twitchEventSubService;
}
