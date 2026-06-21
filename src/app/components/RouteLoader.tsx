export default function RouteLoader({ label = 'Loading page...' }: { label?: string }) {
  return (
    <div className="routeLoadingShell" role="status" aria-live="polite">
      <div className="routeLoadingPanel glass-panel">
        <span className="spinner spinnerLarge" aria-hidden="true" />
        <span className="routeLoadingText">{label}</span>
      </div>
    </div>
  );
}
