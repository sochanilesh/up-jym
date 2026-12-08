/**
 * Fixed, decorative backdrop behind every page: three soft colour glows
 * (lime, violet, cyan) drifting slowly, plus a faint dot grid. CSS-only, so it
 * costs no JavaScript; reduced-motion users get it standing still.
 */
export function AmbientBackground() {
  return (
    <div className="ambient" aria-hidden>
      <div
        className="ambient-blob -right-[12vw] -top-[18vh] h-[60vh] w-[50vw] bg-[#a3e635]/[0.13]"
        style={{ animation: "drift-a 34s ease-in-out infinite alternate" }}
      />
      <div
        className="ambient-blob -left-[10vw] top-[30vh] h-[55vh] w-[42vw] bg-[#8b5cf6]/[0.14]"
        style={{ animation: "drift-b 42s ease-in-out infinite alternate" }}
      />
      <div
        className="ambient-blob -bottom-[20vh] right-[18vw] h-[50vh] w-[45vw] bg-[#0ea5e9]/[0.11]"
        style={{ animation: "drift-c 38s ease-in-out infinite alternate" }}
      />
      <div className="ambient-grid" />
    </div>
  );
}
