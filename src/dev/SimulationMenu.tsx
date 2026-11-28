import { useEffect } from "react";
import { Info } from "lucide-react";

interface Props {
  failApi: boolean;
  reducedMotion: boolean;
  onFailApi: (v: boolean) => void;
  onReducedMotion: (v: boolean) => void;
  onClose: () => void;
}

/** Menu pequeno (fora do DialKit) aberto com a tecla Option. */
export function SimulationMenu({
  failApi,
  reducedMotion,
  onFailApi,
  onReducedMotion,
  onClose,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Simulação"
      className="fixed bottom-4 left-4 z-[9999] w-60 rounded-xl border border-white/10 bg-stone-900 p-3 text-[13px] text-stone-50 shadow-2xl ring-1 ring-black/20"
    >
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-stone-400">
        Simulação · Option
      </p>
      <label className="flex cursor-pointer items-center gap-2 py-1.5">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-white"
          checked={failApi}
          onChange={(e) => onFailApi(e.target.checked)}
        />
        Falha da API ao remover
      </label>
      <label className="flex cursor-pointer items-center gap-2 py-1.5">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-white"
          checked={reducedMotion}
          onChange={(e) => onReducedMotion(e.target.checked)}
        />
        prefers-reduced-motion
        <span className="group relative ml-auto flex">
          <button
            type="button"
            aria-label="Mais informação sobre movimento reduzido"
            aria-describedby="rm-tip"
            className="rounded text-stone-400 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
          <span
            id="rm-tip"
            role="tooltip"
            className="pointer-events-none absolute bottom-full right-0 mb-2 w-52 rounded-lg bg-white px-2.5 py-2 text-[12px] leading-snug text-stone-900 opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
          >
            Só afeta a baía de ações. Os outros componentes só reagem à preferência do sistema,
            porque o CSS deles não usa este atributo.
          </span>
        </span>
      </label>
    </div>
  );
}
