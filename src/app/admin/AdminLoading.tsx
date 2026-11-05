export default function AdminLoading() {
  return (
    <section
      className="admin-panel admin-loading"
      role="status"
      aria-live="polite"
    >
      <span className="admin-loading-spinner" aria-hidden="true" />
      <span>Laddar sidan…</span>
    </section>
  );
}
