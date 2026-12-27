export const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3 border-t border-mist py-3 first:border-0 first:pt-0 last:pb-0">
    <span className="text-[15px] text-muted">{label}</span>
    <span className="text-right text-[15px] font-semibold">{value}</span>
  </div>
)
