import type { EstadoColecao } from "@/types/colecao.types";
import { Etiqueta } from "@/components/admin/AdminUI";

/**
 * Endereço público da coleção, o mesmo que a app partilha. Sem NEXT_PUBLIC_LINK_APP, segue o
 * ambiente da API: o admin de HMG gera links de HMG, que abrem o app de HMG.
 */
export const LINK_APP =
  process.env.NEXT_PUBLIC_LINK_APP ??
  ((process.env.NEXT_PUBLIC_API_URL ?? "").includes("hmg") ? "https://app.hmg.tchilla.com" : "https://app.tchilla.com");
export const linkColecao = (slug: string) => `${LINK_APP}/colecao/${slug}`;

const ESTADOS: Record<EstadoColecao, { rotulo: string; tom: "sucesso" | "neutro" | "aviso" }> = {
  publicada: { rotulo: "Publicada", tom: "sucesso" },
  rascunho: { rotulo: "Rascunho", tom: "aviso" },
  arquivada: { rotulo: "Arquivada", tom: "neutro" },
};

export function EstadoColecaoEtiqueta({ estado }: { estado: EstadoColecao }) {
  const e = ESTADOS[estado];
  return <Etiqueta tom={e.tom}>{e.rotulo}</Etiqueta>;
}

export const NOMES_TIPO: Record<string, string> = { servico: "Serviço", espaco: "Espaço", combo: "Combo" };

/** Rótulo sempre por cima do campo. */
export function CampoForm({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "var(--text-2)" }}>
      <span>{rotulo}</span>
      {children}
      {ajuda && <span className="font-normal" style={{ color: "var(--text-3)" }}>{ajuda}</span>}
    </label>
  );
}
