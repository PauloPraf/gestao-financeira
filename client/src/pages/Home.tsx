/* Ledger Editorial: o sistema original é preservado integralmente; esta camada apenas o apresenta no preview. */
export default function Home() {
  return (
    <main style={{ minHeight: "100vh", width: "100vw", background: "#f8fafc" }}>
      <iframe
        title="Sistema de Gestão Financeira & Crédito"
        src="/sistema-original.html"
        style={{ display: "block", width: "100%", minHeight: "100vh", height: "100vh", border: 0 }}
      />
    </main>
  );
}
