export const PRODUCT_UNIT_TYPES = ['Ltr', 'Kg', 'Piece'] as const;

export type ProductUnitType = (typeof PRODUCT_UNIT_TYPES)[number];

export interface StoredProductMeasure {
  quantity?: number | null;
  unit_type?: string | null;
  unit?: string | null;
}

export interface ProductMeasure {
  quantity: number | null;
  unitType: ProductUnitType | null;
}

function isProductUnitType(value: string | null | undefined): value is ProductUnitType {
  return PRODUCT_UNIT_TYPES.some((unitType) => unitType === value);
}

function parseLegacyUnit(unit: string | null | undefined): ProductMeasure {
  const value = unit?.trim().toLowerCase();
  if (!value) return { quantity: null, unitType: null };

  const match = value.match(/^(\d+(?:\.\d+)?)\s*(kg|kgs|kilogram|kilograms|g|gm|gms|gram|grams|ltr|l|litre|litres|liter|liters|ml|millilitre|millilitres|milliliter|milliliters|pc|pcs|piece|pieces|slice|slices|portion|portions|skewer|skewers|bowl|bowls|plate|plates|pav|pavs)(?:\s+box)?$/);
  if (!match) return { quantity: null, unitType: null };

  const amount = Number(match[1]);
  const legacyUnit = match[2];

  if (['g', 'gm', 'gms', 'gram', 'grams'].includes(legacyUnit)) {
    return { quantity: amount / 1000, unitType: 'Kg' };
  }
  if (['ml', 'millilitre', 'millilitres', 'milliliter', 'milliliters'].includes(legacyUnit)) {
    return { quantity: amount / 1000, unitType: 'Ltr' };
  }
  if (['kg', 'kgs', 'kilogram', 'kilograms'].includes(legacyUnit)) {
    return { quantity: amount, unitType: 'Kg' };
  }
  if (['ltr', 'l', 'litre', 'litres', 'liter', 'liters'].includes(legacyUnit)) {
    return { quantity: amount, unitType: 'Ltr' };
  }
  return { quantity: amount, unitType: 'Piece' };
}

export function resolveProductMeasure(product: StoredProductMeasure): ProductMeasure {
  if (
    typeof product.quantity === 'number' &&
    Number.isFinite(product.quantity) &&
    product.quantity > 0 &&
    isProductUnitType(product.unit_type)
  ) {
    return { quantity: product.quantity, unitType: product.unit_type };
  }

  if (product.quantity == null && product.unit_type == null) {
    return parseLegacyUnit(product.unit);
  }

  return { quantity: null, unitType: null };
}

export function formatProductMeasure(
  quantity: number | null,
  unitType: ProductUnitType | null,
): string | null {
  return quantity != null && unitType ? `${quantity} ${unitType}` : null;
}
