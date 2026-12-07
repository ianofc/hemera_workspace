/**
 * Motor matemático de médias e situação escolar portado do Cortex legado
 * (C:\Users\Ian Santos\Desktop\VSCODE\cortex\app\services\grade_service.py).
 */

export interface WeightedGradeInput {
  valor: number | null | undefined;
  peso?: number | null;
}

export type SituacaoEscolar = "Aprovado" | "Recuperação" | "Reprovado por Falta";

export function calcularMediaPonderada(notasComPesos: WeightedGradeInput[]): number {
  let somaNotas = 0;
  let somaPesos = 0;

  for (const item of notasComPesos) {
    if (item.valor !== null && item.valor !== undefined && Number.isFinite(Number(item.valor))) {
      const peso = item.peso && item.peso > 0 ? Number(item.peso) : 1;
      somaNotas += Number(item.valor) * peso;
      somaPesos += peso;
    }
  }

  if (somaPesos === 0) {
    return 0;
  }

  return Math.round((somaNotas / somaPesos) * 100) / 100;
}

export function calcularTaxaFrequencia(totalRegistros: number, totalPresencas: number): number {
  if (totalRegistros <= 0) {
    return 100;
  }
  return Math.round((totalPresencas / totalRegistros) * 1000) / 10;
}

export function avaliarSituacaoEscolar(
  mediaPonderada: number,
  taxaFrequencia: number,
  mediaMinima = 6.0,
  frequenciaMinima = 75.0,
): SituacaoEscolar {
  if (taxaFrequencia < frequenciaMinima) {
    return "Reprovado por Falta";
  }
  if (mediaPonderada >= mediaMinima) {
    return "Aprovado";
  }
  return "Recuperação";
}
