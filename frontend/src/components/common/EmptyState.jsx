export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="me-card p-8 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-royal-700 mb-3">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

