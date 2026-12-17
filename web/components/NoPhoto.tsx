export function NoPhoto() {
  return (
    <div className="ingredient-panel aspect-video w-full bg-slate-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/no-photo.webp" alt="" className="h-full w-full object-cover" />
    </div>
  );
}
