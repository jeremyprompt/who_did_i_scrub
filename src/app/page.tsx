import Scrubber from "@/components/Scrubber";

export default function Home() {
  return (
    <main className="shell">
      <header className="brand">
        <h1>Who Did I Scrub?</h1>
        <p>
          Drop your full list and the scrubbed set. Matching phones are removed;
          the rest downloads as a new CSV.
        </p>
      </header>
      <Scrubber />
    </main>
  );
}
