import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DialRoot, useDialKit } from "dialkit";
import "dialkit/styles.css";
import { SimulationMenu } from "./SimulationMenu";

/**
 * Painel de controlo da micro-interação (DialKit). Só aparece com Option + . A tecla Option sozinha abre o menu de simulação (falha da API, movimento reduzido).
 *
 * Só os parâmetros principais. Os valores por omissão são exatamente os que o CSS e o
 * componente já usam; enquanto um controlo estiver no valor por omissão não escreve nada
 * (o CSS usa o seu próprio fallback).
 */

export type ResponseMode = "normal" | "falhada";

/** Valores que o JavaScript precisa de conhecer (o resto passa por variáveis CSS --dial-*). */
export interface Tuning {
  responseMode: ResponseMode;
  /** Duração da resposta simulada. */
  latencyMs: number;
  /** Fecho automático do sucesso (fixo). */
  autoCloseMs: number;
  /** Largura da baía no estado inicial e nos estados com mensagem (confirmação, erro, etc.). */
  widthRest: number;
  widthDialog: number;
  /** Saída da baía; coincide com --dial-dur-exit. */
  exitMs: number;
  /** Saída do conteúdo antigo ao trocar de estado. */
  contentOutMs: number;
  rowStaggerMs: number;
  rowWindowMs: number;
  rowExitMs: number;
}

export const DEFAULT_TUNING: Tuning = {
  responseMode: "normal",
  latencyMs: 1800,
  autoCloseMs: 3000,
  widthRest: 480,
  widthDialog: 360,
  exitMs: 240,
  contentOutMs: 190,
  rowStaggerMs: 30,
  rowWindowMs: 240,
  rowExitMs: 280,
};

const TuningContext = createContext<Tuning>(DEFAULT_TUNING);
export const useTuning = () => useContext(TuningContext);

/** Mola sub-amortecida normalizada (0 → 1) como easing `linear()`; ζ = razão de amortecimento. */
function springLinear(zeta: number, omega = 13, steps = 28): string {
  const x = (t: number) => {
    if (zeta >= 1) return 1 - (1 + omega * t) * Math.exp(-omega * t);
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return (
      1 -
      Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t))
    );
  };
  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    const v = Math.round(x(i / steps) * 1000) / 1000;
    return i === 0 || i === steps ? `${v}` : `${v} ${Math.round((i / steps) * 1000) / 10}%`;
  });
  return `linear(${pts.join(", ")})`;
}

/** Valores por omissão (os que o CSS usa quando a variável --dial-* não existe). */
const BASE = {
  /** Elasticidade = 1 − ζ; ζ por omissão é 0,65. */
  elasticidade: 0.35,
  escalaCrescer: 0.94,
  escalaEncolher: 1.03,
  entradaEscala: 0.94,
  entradaY: 14,
  conteudoAtraso: 140,
  conteudoEscala: 0.94,
  cliqueEscala: 0.985,
  linhasEscala: 0.94,
  // Durações (ms) que a velocidade global escala
  durMove: 700,
  durSettle: 520,
  durFade: 220,
  durExit: 240,
  durResize: 170,
  surfaceDelay: 80,
  contentIn: 200,
  contentOut: 190,
  pressMs: 120,
  rowMs: 280,
  rowFadeMs: 200,
  rowScaleMs: 220,
  rowWindowMs: 240,
};

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Escreve a variável na raiz só se difere do valor por omissão. */
function setVar(name: string, value: number, fallback: number, unit = "") {
  const root = document.documentElement;
  if (Math.abs(value - fallback) < 1e-9) root.style.removeProperty(name);
  else root.style.setProperty(name, `${round(value)}${unit}`);
}

export function TuningProvider({ children }: { children: ReactNode }) {
  const v = useDialKit("Baía de ações", {
    simulação: {
      // Um valor alto simula uma resposta demorada
      "duração da resposta": [1800, 0, 20000, 100],
    },
    animação: {
      // Multiplica a velocidade de todas as transições (2 = o dobro da velocidade)
      velocidade: [1, 0.25, 3, 0.05],
      // Mais = mais ressalto ao entrar e ao crescer
      elasticidade: [BASE.elasticidade, 0, 0.7, 0.01],
      "escala ao clicar": [BASE.cliqueEscala, 0.9, 1, 0.005],
    },
    superfície: {
      "duração da entrada": [BASE.durMove, 100, 2000, 10],
      "duração do assentar": [BASE.durSettle, 100, 2000, 10],
      "duração da opacidade": [BASE.durFade, 0, 800, 10],
      "duração da saída": [BASE.durExit, 50, 1000, 10],
      "escala de entrada": [BASE.entradaEscala, 0.7, 1, 0.01],
      "deslocamento de entrada": [BASE.entradaY, 0, 60, 1],
    },
    "troca de estado": {
      "duração do tamanho": [BASE.durResize, 0, 800, 10],
      "atraso do tamanho": [BASE.surfaceDelay, 0, 400, 10],
      "escala ao crescer": [BASE.escalaCrescer, 0.8, 1, 0.01],
      "escala ao encolher": [BASE.escalaEncolher, 1, 1.15, 0.01],
      "conteúdo: duração da entrada": [BASE.contentIn, 0, 800, 10],
      "conteúdo: atraso da entrada": [BASE.conteudoAtraso, 0, 600, 10],
      "conteúdo: duração da saída": [BASE.contentOut, 0, 800, 10],
      "conteúdo: escala": [BASE.conteudoEscala, 0.8, 1, 0.01],
    },
    tabela: {
      _collapsed: true,
      "desfasamento entre linhas": [30, 0, 100, 5],
      "escala ao sair": [BASE.linhasEscala, 0.7, 1, 0.01],
    },
  });

  const speed = v.animação.velocidade;

  // ---- Visibilidade: Option + . mostra / esconde o painel (⌘ colide com atalhos do Figma) ----
  // ⌘ + . serve de alternativa, pois Option + . não funciona no protótipo publicado do Figma Make
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey || e.ctrlKey || e.code !== "Period") return;
      if ((e.altKey && !e.metaKey) || (e.metaKey && !e.altKey)) {
        e.preventDefault();
        setVisible((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---- Menu de simulação (Option): falha da API + movimento reduzido ----
  const [failApi, setFailApi] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Option sozinha (sem outra tecla pelo meio) abre / fecha o menu
  useEffect(() => {
    let clean = false;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Alt") clean = !e.repeat && !e.metaKey && !e.ctrlKey && !e.shiftKey;
      else clean = false;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Alt" && clean) setMenuOpen((o) => !o);
      clean = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Movimento reduzido forçado (soma-se à preferência do sistema)
  useEffect(() => {
    document.documentElement.toggleAttribute("data-force-reduced-motion", reducedMotion);
    return () => document.documentElement.removeAttribute("data-force-reduced-motion");
  }, [reducedMotion]);

  // ---- Variáveis CSS ----
  useEffect(() => {
    const a = v.animação;
    const f = v.superfície;
    const t = v["troca de estado"];
    const root = document.documentElement;
    const k = 1 / a.velocidade; // fator aplicado às durações

    if (a.elasticidade === BASE.elasticidade) root.style.removeProperty("--dial-elastic");
    else root.style.setProperty("--dial-elastic", springLinear(1 - a.elasticidade));
    setVar("--dial-press-scale", a["escala ao clicar"], BASE.cliqueEscala);
    setVar("--dial-press-ms", BASE.pressMs * k, BASE.pressMs, "ms");

    setVar("--dial-dur-move", f["duração da entrada"] * k, BASE.durMove, "ms");
    setVar("--dial-dur-settle", f["duração do assentar"] * k, BASE.durSettle, "ms");
    setVar("--dial-dur-fade", f["duração da opacidade"] * k, BASE.durFade, "ms");
    setVar("--dial-dur-exit", f["duração da saída"] * k, BASE.durExit, "ms");
    setVar("--dial-enter-scale", f["escala de entrada"], BASE.entradaEscala);
    setVar("--dial-enter-y", f["deslocamento de entrada"], BASE.entradaY, "px");

    setVar("--dial-dur-resize", t["duração do tamanho"] * k, BASE.durResize, "ms");
    setVar("--dial-surface-delay", t["atraso do tamanho"] * k, BASE.surfaceDelay, "ms");
    setVar("--dial-pop-grow", t["escala ao crescer"], BASE.escalaCrescer);
    setVar("--dial-pop-shrink", t["escala ao encolher"], BASE.escalaEncolher);
    setVar("--dial-content-in", t["conteúdo: duração da entrada"] * k, BASE.contentIn, "ms");
    setVar("--dial-content-delay", t["conteúdo: atraso da entrada"] * k, BASE.conteudoAtraso, "ms");
    setVar("--dial-content-out", t["conteúdo: duração da saída"] * k, BASE.contentOut, "ms");
    setVar("--dial-content-scale", t["conteúdo: escala"], BASE.conteudoEscala);

    const r = v.tabela;
    setVar("--dial-row-ms", BASE.rowMs * k, BASE.rowMs, "ms");
    setVar("--dial-row-fade-ms", BASE.rowFadeMs * k, BASE.rowFadeMs, "ms");
    setVar("--dial-row-scale-ms", BASE.rowScaleMs * k, BASE.rowScaleMs, "ms");
    setVar("--dial-row-scale", r["escala ao sair"], BASE.linhasEscala);
  }, [v.animação, v.superfície, v["troca de estado"], v.tabela]);

  const tuning = useMemo<Tuning>(
    () => ({
      ...DEFAULT_TUNING,
      responseMode: failApi ? "falhada" : "normal",
      latencyMs: v.simulação["duração da resposta"],
      exitMs: v.superfície["duração da saída"] / speed,
      contentOutMs: v["troca de estado"]["conteúdo: duração da saída"] / speed,
      rowStaggerMs: v.tabela["desfasamento entre linhas"],
      rowWindowMs: BASE.rowWindowMs / speed,
      rowExitMs: BASE.rowMs / speed,
    }),
    [
      failApi,
      v.simulação["duração da resposta"],
      v.superfície,
      v["troca de estado"],
      v.tabela,
      speed,
    ],
  );

  return (
    <TuningContext.Provider value={tuning}>
      {children}
      {visible && <DialRoot position="top-right" productionEnabled />}
      {menuOpen && (
        <SimulationMenu
          failApi={failApi}
          reducedMotion={reducedMotion}
          onFailApi={setFailApi}
          onReducedMotion={setReducedMotion}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </TuningContext.Provider>
  );
}
