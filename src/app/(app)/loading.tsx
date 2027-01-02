export default function Loading() {
  return (
    <div className="stack page-loading" aria-busy="true" aria-label="Yuklanmoqda">
      <div className="skeleton" style={{ height: 36, width: 180, borderRadius: 12 }} />
      <div className="grid g4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 96 }} />)}
      </div>
      <div className="skeleton" style={{ height: 260 }} />
    </div>
  );
}
