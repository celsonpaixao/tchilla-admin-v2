/** Campos do código de referência de uma coleção (null num cupão normal). */
export interface CodigoReferenciaCampos {
  colecaoId: number | null;
  comissaoPercentual: number | null;
  /** AAAA-MM-DD */
  comissaoDesde: string | null;
  /** AAAA-MM-DD */
  comissaoAte: string | null;
  bonusCombo: number | null;
  beneficiario: string | null;
}

export interface CupomData extends Partial<CodigoReferenciaCampos> {
  id: number;
  nome: string;
  porcentagemDesconto: number;
  /** null num cupão sem validade. */
  validoAte: string | null;
  ativo: boolean;
  criadoEm: string;
  colecaoSlug?: string | null;
  colecaoTitulo?: string | null;
}

export interface CreateCupomRequest extends Partial<CodigoReferenciaCampos> {
  nome: string;
  porcentagemDesconto: number;
  validoAte: string;
}

/** Só muda o que vier: activar/desactivar não apaga a configuração da referência. */
export interface UpdateCupomRequest extends Partial<CodigoReferenciaCampos> {
  id: number;
  nome?: string;
  porcentagemDesconto?: number;
  validoAte?: string;
  ativo?: boolean;
}

export const eCodigoReferencia = (c: Pick<CupomData, "colecaoId" | "comissaoPercentual">) =>
  c.colecaoId != null || c.comissaoPercentual != null;
