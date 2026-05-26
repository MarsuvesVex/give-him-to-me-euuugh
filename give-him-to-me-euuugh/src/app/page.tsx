export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#15120f] px-6 py-16 text-[#f7ead7]">
      <div className="w-full max-w-4xl rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top,#4b3421_0%,#241a14_40%,#110d0b_100%)] p-10 shadow-[0_30px_120px_rgba(0,0,0,0.45)]">
        <p className="font-mono text-xs uppercase tracking-[0.4em] text-[#d8ab74]">
          OBS Follow Overlay
        </p>
        <h1 className="mt-4 max-w-2xl font-sans text-5xl font-semibold tracking-tight text-white">
          Twitch follow alerts stream from this Next.js app to your browser
          source.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-[#eadfce]">
          Use <span className="font-mono">/overlay/follow</span> as the OBS
          browser source. Put your media in{" "}
          <span className="font-mono">public/alerts</span>, then verify relay
          state at <span className="font-mono">/api/twitch/status</span>.
        </p>
      </div>
    </main>
  );
}
