export default function PendingReceiptDot({ count }) {
  if (!count) return null;

  const label = `${count} รายการรอรับเข้าหนังสือ`;

  return (
    <span
      className="relative ml-auto flex h-3 w-3 shrink-0"
      role="status"
      aria-label={label}
      title={label}
    >
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-background" />
    </span>
  );
}
