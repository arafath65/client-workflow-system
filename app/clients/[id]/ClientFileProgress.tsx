type ClientFileProgressProps = {
  completed: number;
  total: number;
  fileStatus: string;
};

export default function ClientFileProgress({
  completed,
  total,
  fileStatus,
}: ClientFileProgressProps) {
  const percentage =
    total > 0
      ? Math.round((completed / total) * 100)
      : 0;

  const isCompleted =
    fileStatus === "COMPLETED";

  return (
    <div className="min-w-0 max-w-[112px]">
      <div className="flex items-center gap-1.5">
        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/[0.06]">
          <div
            className={`h-full rounded-full transition-all ${
              isCompleted
                ? "bg-green-500"
                : "bg-[#f9a800]"
            }`}
            style={{
              width: `${percentage}%`,
            }}
          />
        </div>

        <span className="shrink-0 text-right text-[11px] font-semibold tabular-nums text-black/65">
          {percentage}%
        </span>
      </div>

      <p className="mt-2 text-[10px] text-black/40">
        {completed} of {total} completed
      </p>
    </div>
  );
}