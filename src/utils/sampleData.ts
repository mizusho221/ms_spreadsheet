import type { SheetData } from '../types/spreadsheet';

export function createSampleSalesSheet(): SheetData {
  const headerStyle = {
    bold: true,
    bgColor: '#e8f0fe',
    textColor: '#1a365d',
    align: 'center' as const,
  };

  return {
    A1: { raw: '商品名', style: headerStyle },
    B1: { raw: 'カテゴリ', style: headerStyle },
    C1: { raw: '単価 (円)', style: headerStyle },
    D1: { raw: '販売数', style: headerStyle },
    E1: { raw: '売上合計', style: headerStyle },
    F1: { raw: '目標達成', style: headerStyle },

    A2: { raw: 'ブレンドコーヒー' },
    B2: { raw: 'ドリンク' },
    C2: { raw: '480', style: { numberFormat: 'currency', align: 'right' } },
    D2: { raw: '124', style: { align: 'right' } },
    E2: { raw: '=C2*D2', style: { numberFormat: 'currency', align: 'right' } },
    F2: { raw: '=IF(E2>=50000,"達成","あと少し")', style: { align: 'center' } },

    A3: { raw: 'カフェラテ' },
    B3: { raw: 'ドリンク' },
    C3: { raw: '550', style: { numberFormat: 'currency', align: 'right' } },
    D3: { raw: '98', style: { align: 'right' } },
    E3: { raw: '=C3*D3', style: { numberFormat: 'currency', align: 'right' } },
    F3: { raw: '=IF(E3>=50000,"達成","あと少し")', style: { align: 'center' } },

    A4: { raw: 'チーズケーキ' },
    B4: { raw: 'フード' },
    C4: { raw: '620', style: { numberFormat: 'currency', align: 'right' } },
    D4: { raw: '65', style: { align: 'right' } },
    E4: { raw: '=C4*D4', style: { numberFormat: 'currency', align: 'right' } },
    F4: { raw: '=IF(E4>=50000,"達成","あと少し")', style: { align: 'center' } },

    A5: { raw: 'クロワッサン' },
    B5: { raw: 'フード' },
    C5: { raw: '380', style: { numberFormat: 'currency', align: 'right' } },
    D5: { raw: '142', style: { align: 'right' } },
    E5: { raw: '=C5*D5', style: { numberFormat: 'currency', align: 'right' } },
    F5: { raw: '=IF(E5>=50000,"達成","あと少し")', style: { align: 'center' } },

    A6: { raw: '抹茶ラテ' },
    B6: { raw: 'ドリンク' },
    C6: { raw: '590', style: { numberFormat: 'currency', align: 'right' } },
    D6: { raw: '76', style: { align: 'right' } },
    E6: { raw: '=C6*D6', style: { numberFormat: 'currency', align: 'right' } },
    F6: { raw: '=IF(E6>=50000,"達成","あと少し")', style: { align: 'center' } },

    A8: { raw: '合計', style: { bold: true, bgColor: '#f1f5f9' } },
    B8: { raw: '', style: { bgColor: '#f1f5f9' } },
    C8: { raw: '=AVERAGE(C2:C6)', style: { numberFormat: 'currency', align: 'right', bgColor: '#f1f5f9' } },
    D8: { raw: '=SUM(D2:D6)', style: { bold: true, align: 'right', bgColor: '#f1f5f9' } },
    E8: { raw: '=SUM(E2:E6)', style: { bold: true, numberFormat: 'currency', align: 'right', bgColor: '#f1f5f9' } },
    F8: { raw: '=CONCAT(COUNT(E2:E6),"品目")', style: { align: 'center', bgColor: '#f1f5f9' } },
  };
}
