import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, Pencil, RotateCw, Check, LoaderCircle, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTuning } from "@/dev/tuning";

/**
 * Baía de ações: uma única superfície flutuante, centrada sobre a tabela.
 * Só o conteúdo muda entre estados; a superfície (fundo, sombra, largura) é constante
 * e apenas a altura acompanha o conteúdo.
 */

type Phase = "idle" | "confirm" | "loading" | "success" | "error";

interface BulkActionBayProps {
  selectedIds: string[];
  /** Remove os produtos. Rejeita a promessa em caso de falha. */
  onRemove: (ids: string[]) => Promise<void>;
  onClearSelection: () => void;
}

// Estados curtos (0) vs. de decisão (1): é aí que a superfície muda de tamanho
const RANK: Record<Phase, number> = { idle: 0, loading: 0, success: 0, confirm: 1, error: 1 };

// Largura por estado: só o estado inicial é largo; a confirmação e os estados que a espelham
// (loading, sucesso, erro) são mais estreitos. Os valores vêm do painel de controlo.
const fit = (px: number) => `min(${px}px, calc(100vw - 2rem))`;
// Margem esquerda que centra um bloco de largura fixa dentro da superfície, mesmo enquanto
// esta ainda está a animar a largura (o texto não volta a quebrar durante a transição)
const centerOffset = (px: number) => `calc(50% - ${fit(px)} / 2)`;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * Botão "Fechar em Ns": o fundo esvazia de cheio a vazio em `durationMs` e a baía fecha no fim.
 * O número lê o tempo da própria animação CSS, por isso fica sempre sincronizado com o fundo
 * (incluindo quando a animação está em pausa por foco de teclado).
 */
function CloseCountdownButton({
  ghost,
  durationMs,
  onClose,
  onExpire,
}: {
  ghost: boolean;
  durationMs: number;
  onClose: () => void;
  onExpire: () => void;
}) {
  const fillRef = useRef<HTMLSpanElement>(null);
  const [seconds, setSeconds] = useState(Math.ceil(durationMs / 1000));

  useEffect(() => {
    if (ghost) return;
    const tick = () => {
      const anim = fillRef.current?.getAnimations()[0];
      const elapsed = Number(anim?.currentTime ?? 0);
      setSeconds(Math.max(1, Math.ceil((durationMs - elapsed) / 1000)));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [ghost, durationMs]);

  return (
    <Button
      variant="outline"
      size="xs"
      className="relative overflow-hidden tabular-nums"
      aria-label="Fechar"
      onClick={onClose}
    >
      <span
        ref={fillRef}
        aria-hidden
        className="bay-progress absolute inset-0 origin-left bg-stone-200"
        style={
          ghost
            ? { animation: "none", transform: "scaleX(0)" }
            : { animationDuration: `${durationMs}ms` }
        }
        onAnimationEnd={ghost ? undefined : onExpire}
      />
      <span className="relative" aria-hidden>
        Fechar em {seconds}s
      </span>
    </Button>
  );
}

export function BulkActionBay({ selectedIds, onRemove, onClearSelection }: BulkActionBayProps) {
  const tuning = useTuning();
  const widthOf = (ph: Phase) => (ph === "idle" ? tuning.widthRest : tuning.widthDialog);
  const [phase, setPhase] = useState<Phase>("idle");
  // Contagem congelada no momento em que a operação arranca
  const [operationCount, setOperationCount] = useState(0);
  const selectedCount = selectedIds.length;

  const active = selectedCount > 0 || phase !== "idle";
  const [mounted, setMounted] = useState(active);

  // Mantém a baía na árvore durante a animação de saída
  useEffect(() => {
    if (active) {
      setMounted(true);
      return;
    }
    const t = setTimeout(() => {
      setMounted(false);
      setSwap((s) => (s.pop || !s.fresh ? { ...s, pop: null, fresh: true } : s)); // reabrir = entrada nova
    }, tuning.exitMs);
    return () => clearTimeout(t);
  }, [active]);

  // Durante a saída a seleção já é 0: mostra o último valor em vez de "0 selecionados"
  const lastCount = useRef(selectedCount);
  if (selectedCount > 0) lastCount.current = selectedCount;
  const displayCount = selectedCount > 0 ? selectedCount : lastCount.current;

  // Se a seleção ficar vazia durante a confirmação, não há nada para confirmar
  useEffect(() => {
    if (phase === "confirm" && selectedCount === 0) setPhase("idle");
  }, [phase, selectedCount]);

  // Clique: a superfície carrega (scale ↓) e fica carregada até a mudança de estado. Nesse momento
  // largamos: o `scale` volta a 1 com a curva da transição de tamanho (elástica a crescer, suave a
  // encolher), em vez de ressaltar sozinho. Sem mudança de estado, volta suavemente, sem rebote.
  const [pressed, setPressed] = useState(false);
  const pressedRef = useRef(false);
  const fromPressRef = useRef(false);
  const releasePress = () => {
    pressedRef.current = false;
    setPressed(false);
  };
  const afterClick = (fn: () => void) => {
    // Sem atraso: o estado muda logo; o `scale` carregado já faz o arranque da transição
    fromPressRef.current = pressedRef.current;
    fn();
    releasePress();
  };

  const run = useCallback(
    async (ids: string[]) => {
      setOperationCount(ids.length);
      setPhase("loading");
      try {
        await onRemove(ids);
        setPhase("success");
      } catch {
        setPhase("error");
      }
    },
    [onRemove],
  );

  // Último conjunto submetido, para "Tentar novamente"
  const submittedIds = useRef<string[]>([]);
  const submit = () => {
    const ids = selectedIds;
    afterClick(() => {
      submittedIds.current = ids;
      run(ids);
    });
  };
  const retry = () => afterClick(() => run(submittedIds.current));

  const closeBayNow = () => setPhase("idle");
  const closeBay = () => afterClick(closeBayNow);
  const cancelConfirm = () => afterClick(closeBayNow);

  // ---- Transição entre estados: o conteúdo anterior sai na direção do percurso ----
  // Avançar (confirmar, remover, resultado) = sobe; voltar ao início = desce.
  // O loading vive dentro da confirmação (o botão ganha um spinner): para a troca de conteúdo
  // e de tamanho é a mesma vista.
  const view: Phase = phase === "loading" ? "confirm" : phase;
  const [swap, setSwap] = useState<{
    phase: Phase;
    prev: Phase | null;
    dir: "forward" | "back";
    seq: number;
    // Escala da superfície ao mudar de tamanho; a/b alternam para reiniciar a animação
    pop: { id: "a" | "b"; grow: boolean; press: boolean } | null;
    // true até à primeira mudança de estado: o conteúdo entra sem atraso com a superfície
    fresh: boolean;
  }>({ phase: view, prev: null, dir: "forward", seq: 0, pop: null, fresh: true });
  if (swap.phase !== view) {
    setSwap({
      phase: view,
      prev: swap.phase,
      dir: view === "idle" ? "back" : "forward",
      seq: swap.seq + 1,
      fresh: false,
      pop:
        RANK[view] === RANK[swap.phase]
          ? null
          : {
              id: swap.seq % 2 === 0 ? "a" : "b",
              grow: RANK[view] > RANK[swap.phase],
              press: fromPressRef.current,
            },
    });
  }
  // A animação de escala termina por si; limpar evita que o atributo condicione cliques seguintes
  useEffect(() => {
    fromPressRef.current = false;
    if (swap.seq === 0) return;
    const seq = swap.seq;
    const t = setTimeout(
      () => setSwap((s) => (s.seq === seq && s.pop ? { ...s, pop: null } : s)),
      900,
    );
    return () => clearTimeout(t);
  }, [swap.seq]);
  useEffect(() => {
    if (!swap.prev) return;
    const t = setTimeout(() => setSwap((s) => ({ ...s, prev: null })), tuning.contentOutMs + 70);
    return () => clearTimeout(t);
  }, [swap.prev, swap.seq]);

  // ---- Altura animada: a superfície acompanha o conteúdo ----
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted]);

  // ---- Clique: largar o ponteiro sem mudança de estado devolve a superfície ao tamanho normal ----
  useEffect(() => {
    if (!pressed) return;
    let t: number | undefined;
    const up = () => {
      // o `click` (se houver) já mudou o estado; caso contrário, voltar ao tamanho normal
      t = window.setTimeout(releasePress, 40);
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [pressed]);

  // ---- Foco: nunca deixar o foco cair no vazio quando o botão desaparece ----
  const surfaceRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const prevPhase = useRef<Phase>(phase);

  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = phase;
    if (prev === phase) return;
    if (phase === "confirm") cancelRef.current?.focus(); // ação segura em primeiro
    else if (phase === "error") retryRef.current?.focus();
    else if (phase === "idle" && prev === "confirm") removeRef.current?.focus();
    else if (phase === "loading" || phase === "success") surfaceRef.current?.focus();
  }, [phase]);

  if (!active && !mounted) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (phase === "confirm") cancelConfirm();
    else if (phase === "error" || phase === "success") closeBay();
  };

  const failureTitle =
    operationCount === 1
      ? "Não foi possível remover o produto"
      : `Não foi possível remover os ${operationCount} produtos`;

  const announcement = {
    idle: `${displayCount} ${plural(displayCount, "produto selecionado", "produtos selecionados")}`,
    confirm: "Confirmação necessária para remover os produtos.",
    loading: `A remover ${operationCount} ${plural(operationCount, "produto", "produtos")}.`,
    success: `${operationCount} ${plural(operationCount, "produto removido", "produtos removidos")}.`,
    error: `${failureTitle} Nenhuma alteração foi feita ao catálogo.`,
  }[phase];

  // Conteúdo de cada estado. `ghost` = cópia que está a sair: sem refs nem temporizadores.
  const renderPhase = (ph: Phase, ghost: boolean) => {
    // A confirmação mostra o spinner enquanto a chamada decorre (e enquanto sai para o resultado)
    const loading =
      ph === "confirm" && (ghost ? phase === "success" || phase === "error" : phase === "loading");
    const count = loading ? operationCount : selectedCount;
    return (
      <>
        {ph === "idle" && (
          <div className="flex min-h-[52px] items-center gap-1.5 p-3">
            <span className="mr-auto whitespace-nowrap text-xs font-medium tabular-nums text-stone-500">
              {displayCount} {plural(displayCount, "selecionado", "selecionados")}
            </span>
            <Button variant="outline" size="xs" className="pl-2 pr-2.5">
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
              Editar
            </Button>
            <Button
              ref={ghost ? undefined : removeRef}
              variant="destructive"
              size="xs"
              className="pl-2 pr-2.5"
              onClick={() => afterClick(() => setPhase("confirm"))}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Remover
            </Button>
            <Button variant="ghost" size="xs" onClick={() => afterClick(onClearSelection)}>
              Limpar seleção
            </Button>
          </div>
        )}

        {ph === "confirm" && (
          <div className="flex flex-col items-center justify-center px-5 py-3 text-center">
            <AlertTriangle
              className="mb-2 h-4 w-4 shrink-0 text-red-700"
              strokeWidth={1.75}
              aria-hidden
            />
            <div>
              <p className="text-[13px] leading-5 font-medium text-stone-800">
                Remover {count} {plural(count, "produto", "produtos")}?
              </p>
              <p className="mt-0.5 text-xs leading-4 text-stone-500">
                {plural(
                  count,
                  "O produto selecionado será permanentemente removido do catálogo e das lojas.",
                  "Os produtos selecionados serão permanentemente removidos do catálogo e das lojas.",
                )}
              </p>
            </div>
            {/* "Remover" estava à direita: a ação segura ocupa agora essa posição, para que um
                duplo clique não confirme a remoção. O destrutivo fica à esquerda e sem foco. */}
            <div className="mt-3 flex items-center justify-center gap-1.5">
              <Button
                variant="destructive"
                size="xs"
                className="disabled:opacity-100"
                data-loading={loading}
                disabled={loading}
                onClick={submit}
              >
                {/* Sempre presente: ao carregar, abre espaço (largura) e entra com opacidade + escala */}
                <span className="bay-btn-spinner" aria-hidden>
                  <LoaderCircle className="bay-spinner h-3.5 w-3.5" />
                </span>
                Remover
              </Button>
              <Button
                ref={ghost ? undefined : cancelRef}
                variant="outline"
                size="xs"
                className="min-w-[5.5rem]"
                disabled={loading}
                onClick={cancelConfirm}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {ph === "success" && (
          <div className="flex items-center gap-3 p-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700">
              <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] leading-5 font-medium text-stone-800">
                {operationCount} {plural(operationCount, "produto removido", "produtos removidos")}
              </p>
            </div>
            <CloseCountdownButton
              ghost={ghost}
              durationMs={tuning.autoCloseMs}
              onClose={closeBay}
              onExpire={closeBayNow}
            />
          </div>
        )}

        {ph === "error" && (
          <div className="flex flex-col items-center justify-center px-5 py-3 text-center">
            <AlertTriangle
              className="mb-2 h-4 w-4 shrink-0 text-red-700"
              strokeWidth={1.75}
              aria-hidden
            />
            <div>
              <p className="text-[13px] leading-5 font-medium text-stone-800">{failureTitle}</p>
              <p className="mt-0.5 text-xs leading-4 text-stone-500">
                Nenhuma alteração foi feita ao catálogo. Tente novamente dentro de momentos.
              </p>
            </div>
            <div className="mt-3 flex items-center justify-center gap-1.5">
              <Button variant="outline" size="xs" className="min-w-[5.5rem]" onClick={closeBay}>
                Cancelar
              </Button>
              <Button
                ref={ghost ? undefined : retryRef}
                variant="default"
                size="xs"
                className="pl-2 pr-2.5"
                onClick={retry}
              >
                <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                Tentar novamente
              </Button>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center px-4">
      <div
        ref={surfaceRef}
        role="region"
        aria-label="Ações em massa"
        aria-busy={phase === "loading"}
        tabIndex={-1}
        data-state={active ? "open" : "closed"}
        data-phase={phase}
        data-pressed={pressed}
        onPointerDown={() => {
          pressedRef.current = true;
          setPressed(true);
        }}
        data-pop={swap.pop?.id}
        data-pop-dir={swap.pop ? (swap.pop.grow ? "grow" : "shrink") : undefined}
        data-pop-press={swap.pop?.press}
        onKeyDown={onKeyDown}
        className="action-bay pointer-events-auto relative overflow-hidden rounded-[16px] border border-transparent bg-white text-stone-900 shadow-popover outline-none"
        style={{ height, width: fit(widthOf(view)) }}
      >
        {/* Anúncio para leitores de ecrã, independente do conteúdo visual */}
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>

        {/* Conteúdo ancorado ao fundo: a baía cresce para cima, por isso o fundo fica parado no ecrã
            e o conteúdo é revelado em vez de se deslocar com a superfície. */}
        <div ref={contentRef} className="absolute inset-x-0 bottom-0">
          <div
            key={view}
            className="action-bay-content"
            data-fresh={swap.fresh}
            style={{ width: fit(widthOf(view)), marginLeft: centerOffset(widthOf(view)) }}
          >
            {renderPhase(view, false)}
          </div>
          {swap.prev && (
            <div
              key={`out-${swap.prev}-${swap.seq}`}
              className="action-bay-content-out"
              data-dir={swap.dir}
              aria-hidden
              inert
              style={{ width: fit(widthOf(swap.prev)), left: centerOffset(widthOf(swap.prev)) }}
            >
              {renderPhase(swap.prev, true)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
