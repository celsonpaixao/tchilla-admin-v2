"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addMonths, format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import type { ColecaoAdmin } from "@/types/colecao.types";
import type { CupomData } from "@/types/cupom.types";
import { atualizarCupom, criarCupom } from "@/actions/cupom.actions";
import { GlobalButton } from "@/components/global/GlobalButton";
import { ToolbarInput } from "@/components/global/FiltrosUI";
import { Cartao, Etiqueta } from "@/components/admin/AdminUI";
import { CampoForm, linkColecao } from "./ColecaoUI";

/* Igual ao RegrasCupom do back-end e ao que a app aceita no ?ref=. */
const FORMATO = /^[A-Z0-9_-]{3,40}$/;
const PERCENTUAL_PADRAO = "3";

const hoje = () => format(new Date(), "yyyy-MM-dd");
const umAnoDepois = (dia: string) => format(addMonths(parseISO(dia), 12), "yyyy-MM-dd");
const dataCurta = (dia: string | null | undefined) => (dia ? format(parseISO(dia), "dd MMM yyyy", { locale: ptBR }) : "—");
/* O servidor só atribui a venda enquanto o cupão é válido: até ao fim do último dia da comissão. */
const validoAteDe = (ate: string) => `${ate}T23:59:59.000Z`;

export const linkComCodigo = (slug: string, codigo: string) => `${linkColecao(slug)}?ref=${encodeURIComponent(codigo)}`;

interface Formulario {
  id: number | null;
  nome: string;
  beneficiario: string;
  percentual: string;
  desde: string;
  ate: string;
  bonus: string;
}

function formularioNovo(colecao: ColecaoAdmin): Formulario {
  const desde = colecao.dataEvento?.slice(0, 10) || hoje();
  return { id: null, nome: "", beneficiario: colecao.usuarioNome ?? "", percentual: PERCENTUAL_PADRAO, desde, ate: umAnoDepois(desde), bonus: "" };
}

function formularioDe(c: CupomData): Formulario {
  const desde = c.comissaoDesde ?? hoje();
  return {
    id: c.id,
    nome: c.nome,
    beneficiario: c.beneficiario ?? "",
    percentual: c.comissaoPercentual != null ? String(c.comissaoPercentual) : PERCENTUAL_PADRAO,
    desde,
    ate: c.comissaoAte ?? umAnoDepois(desde),
    bonus: c.bonusCombo != null ? String(c.bonusCombo) : "",
  };
}

function erroDe(f: Formulario): string | null {
  if (!FORMATO.test(f.nome)) return "O código só pode ter letras, números, - e _ (3 a 40).";
  if (!f.beneficiario.trim()) return "Indica quem recebe a comissão.";
  const pct = Number(f.percentual);
  if (!(pct > 0 && pct <= 50)) return "A comissão tem de estar entre 0 e 50%.";
  if (!f.desde || !f.ate) return "Indica o início e o fim da comissão.";
  if (f.ate < f.desde) return "O fim não pode ser antes do início.";
  if (f.bonus !== "" && !(Number(f.bonus) >= 0)) return "O bónus não pode ser negativo.";
  return null;
}

/*
 * Código de quem divulga a coleção (ex.: o casal). Vai no link `?ref=`: o cliente não escreve nada
 * nem tem desconto, e quem divulga recebe a comissão das reservas pagas dos anúncios da coleção.
 */
export function CodigosReferencia({ colecao, codigos, erro: erroCarregar }: { colecao: ColecaoAdmin; codigos: CupomData[]; erro?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<Formulario | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, startGravar] = useTransition();

  const publicada = colecao.estado === "publicada";
  const invalido = form ? erroDe(form) : null;

  function alterar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setForm((f) => (f ? { ...f, [campo]: valor } : f));
  }

  function guardar() {
    if (!form || invalido) return;
    setErro(null);
    const corpo = {
      nome: form.nome,
      porcentagemDesconto: 0,
      validoAte: validoAteDe(form.ate),
      colecaoId: colecao.id,
      comissaoPercentual: Number(form.percentual),
      comissaoDesde: form.desde,
      comissaoAte: form.ate,
      beneficiario: form.beneficiario.trim(),
      bonusCombo: form.bonus === "" ? null : Number(form.bonus),
    };
    const editar = form.id;
    startGravar(async () => {
      const res = editar ? await atualizarCupom({ id: editar, ...corpo }) : await criarCupom(corpo);
      if (!res.success) {
        setErro(res.error);
        return;
      }
      toast.success(editar ? "Código actualizado" : "Código criado", {
        description: publicada ? "Copia o link e envia-o a quem divulga." : "O link só abre depois de publicares a coleção.",
      });
      setForm(null);
      router.refresh();
    });
  }

  function alternar(c: CupomData) {
    startGravar(async () => {
      const res = await atualizarCupom({ id: c.id, ativo: !c.ativo });
      if (!res.success) {
        toast.error("Não foi possível alterar o código", { description: res.error });
        return;
      }
      toast.success(c.ativo ? "Código desactivado" : "Código activado", {
        description: c.ativo ? "As reservas novas deixam de lhe ser atribuídas." : undefined,
      });
      router.refresh();
    });
  }

  function copiar(c: CupomData) {
    navigator.clipboard.writeText(linkComCodigo(colecao.slug, c.nome)).then(() => toast.success("Link copiado"));
  }

  return (
    <Cartao
      titulo={`Código de referência${codigos.length ? ` (${codigos.length})` : ""}`}
      acao={!form && (
        <GlobalButton size="sm" variant="secondary" onClick={() => { setErro(null); setForm(formularioNovo(colecao)); }}>
          Novo código
        </GlobalButton>
      )}
    >
      <p className="text-sm mb-3" style={{ color: "var(--text-3)" }}>
        Quem divulga a coleção recebe uma comissão das reservas pagas dos anúncios dela feitas a partir do link. O cliente não escreve nada e não tem desconto.
      </p>

      {erroCarregar && (
        <p role="alert" className="text-sm mb-3" style={{ color: "var(--danger-fg)" }}>Não foi possível carregar os códigos: {erroCarregar}</p>
      )}

      {codigos.length > 0 && (
        <ul className="flex flex-col gap-2 mb-3">
          {codigos.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-3 rounded-lg" style={{ border: "1px solid var(--border)", opacity: c.ativo ? 1 : 0.65 }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold" style={{ color: "var(--text)", fontFamily: "var(--mono)", letterSpacing: "0.04em" }}>{c.nome}</span>
                <Etiqueta tom={c.ativo ? "sucesso" : "neutro"}>{c.ativo ? "Activo" : "Inactivo"}</Etiqueta>
                <span className="text-sm" style={{ color: "var(--text-2)" }}>{c.beneficiario ?? "Sem beneficiário"}</span>
              </div>
              <p className="text-xs" style={{ color: "var(--text-3)" }}>
                {c.comissaoPercentual}% · de {dataCurta(c.comissaoDesde)} a {dataCurta(c.comissaoAte)}
                {c.bonusCombo != null ? ` · bónus de ${c.bonusCombo.toLocaleString("pt-AO")} Kz pela coleção completa` : " · bónus por definir"}
              </p>
              <code className="text-xs break-all rounded-md px-2 py-1.5" style={{ background: "var(--gray-50)", border: "1px solid var(--border)", color: "var(--text-2)" }}>
                {linkComCodigo(colecao.slug, c.nome)}
              </code>
              <div className="flex flex-wrap gap-1.5">
                <GlobalButton size="sm" variant="ghost" disabled={!c.ativo} onClick={() => copiar(c)}>Copiar link</GlobalButton>
                <GlobalButton size="sm" variant="ghost" disabled={aGravar} onClick={() => { setErro(null); setForm(formularioDe(c)); }}>Editar</GlobalButton>
                <GlobalButton size="sm" variant="ghost" disabled={aGravar} onClick={() => alternar(c)}>{c.ativo ? "Desactivar" : "Activar"}</GlobalButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {codigos.length === 0 && !form && !erroCarregar && (
        <p className="text-sm" style={{ color: "var(--text-3)" }}>Esta coleção ainda não tem código.</p>
      )}

      {form && (
        <div className="flex flex-col gap-3 p-3 rounded-lg" style={{ border: "1px solid var(--border)", background: "var(--gray-25)" }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoForm rotulo="Código" ajuda="Letras, números, - e _. Fica no fim do link.">
              <ToolbarInput
                value={form.nome}
                maxLength={40}
                onChange={(e) => alterar("nome", e.target.value.toUpperCase().replace(/\s/g, ""))}
                placeholder="CASALEC"
                style={{ fontFamily: "var(--mono)", letterSpacing: "0.05em" }}
              />
            </CampoForm>
            <CampoForm rotulo="Quem recebe" ajuda="Nome para a listagem; os dados bancários ficam fora do sistema.">
              <ToolbarInput value={form.beneficiario} maxLength={120} onChange={(e) => alterar("beneficiario", e.target.value)} placeholder="Elsandro e Cleópatra" />
            </CampoForm>
            <CampoForm rotulo="Comissão (%)">
              <ToolbarInput type="number" min={0.01} max={50} step={0.01} value={form.percentual} onChange={(e) => alterar("percentual", e.target.value)} />
            </CampoForm>
            <CampoForm rotulo="Bónus pela coleção completa (Kz, opcional)" ajuda="Vazio = ainda por fechar.">
              <ToolbarInput type="number" min={0} step={1} value={form.bonus} onChange={(e) => alterar("bonus", e.target.value)} />
            </CampoForm>
            <CampoForm rotulo="Comissão desde" ajuda={colecao.dataEvento ? "Por omissão, a data do evento." : undefined}>
              <ToolbarInput
                type="date"
                value={form.desde}
                onChange={(e) => {
                  const desde = e.target.value;
                  setForm((f) => (f ? { ...f, desde, ate: f.id || !desde ? f.ate : umAnoDepois(desde) } : f));
                }}
              />
            </CampoForm>
            <CampoForm rotulo="Comissão até" ajuda="O código deixa de atribuir vendas depois deste dia.">
              <ToolbarInput type="date" value={form.ate} min={form.desde} onChange={(e) => alterar("ate", e.target.value)} />
            </CampoForm>
          </div>

          {(erro || (invalido && form.nome)) && (
            <p role="alert" className="text-sm" style={{ color: "var(--danger-fg)" }}>{erro ?? invalido}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <GlobalButton variant="accent" size="sm" loading={aGravar} disabled={!!invalido} onClick={guardar}>
              {form.id ? "Guardar código" : "Criar código"}
            </GlobalButton>
            <GlobalButton variant="secondary" size="sm" disabled={aGravar} onClick={() => { setForm(null); setErro(null); }}>Cancelar</GlobalButton>
          </div>
        </div>
      )}

      {!publicada && (codigos.length > 0 || form) && (
        <p className="text-xs mt-3" style={{ color: "var(--warning-fg, var(--text-3))" }}>O link só abre na app depois de a coleção estar publicada.</p>
      )}
    </Cartao>
  );
}
