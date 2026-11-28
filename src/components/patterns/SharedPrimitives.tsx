import { ImageOff, Image as ImageIcon } from "lucide-react";
import { ProductStatus } from "@/data/catalog";
import { cn } from "@/lib/utils";

export function ImagePlaceholder({
  hasImage,
  size = "md",
  className,
}: {
  hasImage: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClasses = {
    sm: "h-8 w-8 rounded-[6px]",
    md: "h-9 w-9 rounded-[6px]",
    lg: "h-24 w-full rounded-[8px]",
  }[size];

  if (!hasImage) {
    return (
      <div
        title="Sem imagem"
        className={cn(
          "flex shrink-0 items-center justify-center border border-dashed border-amber-400/70 bg-amber-500/[0.06] text-amber-600",
          sizeClasses,
          className,
        )}
      >
        <div className="flex flex-col items-center gap-0.5">
          <ImageOff className="h-3.5 w-3.5" strokeWidth={1.5} />
          {size === "lg" && <span className="text-[11px] font-medium">Sem imagem</span>}
        </div>
      </div>
    );
  }

  return (
    <div
      title="Imagem presente (placeholder)"
      className={cn(
        "flex shrink-0 items-center justify-center bg-stone-100/90 text-stone-400 outline-1 -outline-offset-1 outline-[oklch(0_0_0_/_0.1)] dark:outline-[oklch(1_0_0_/_0.1)]",
        sizeClasses,
        className,
      )}
    >
      <div className="flex flex-col items-center gap-0.5">
        <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
        {size === "lg" && <span className="text-[11px] text-stone-500">Placeholder</span>}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: ProductStatus }) {
  const styles: Record<ProductStatus, string> = {
    Ativo:
      "bg-emerald-500/[0.08] text-emerald-800 shadow-[inset_0_0_0_1px_oklch(0.55_0.14_155_/_0.18)]",
    Rascunho:
      "bg-amber-500/[0.09] text-amber-800 shadow-[inset_0_0_0_1px_oklch(0.65_0.15_75_/_0.22)]",
    Inativo:
      "bg-stone-900/[0.055] text-stone-600 shadow-[inset_0_0_0_1px_oklch(0.22_0.012_75_/_0.08)]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[6px] border border-transparent px-2 py-0.5 text-[11.5px] font-medium leading-4",
        styles[status],
      )}
    >
      {status}
    </span>
  );
}
