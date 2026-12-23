import { formatProductMeasure, resolveProductMeasure } from './product-measure.js';

describe('product measure', () => {
  it('converts legacy gram and millilitre labels to kg and litres', () => {
    expect(resolveProductMeasure({ unit: '250g' })).toEqual({
      quantity: 0.25,
      unitType: 'Kg',
    });
    expect(resolveProductMeasure({ unit: '300 ml' })).toEqual({
      quantity: 0.3,
      unitType: 'Ltr',
    });
  });

  it('normalizes counted legacy units to Piece', () => {
    expect(resolveProductMeasure({ unit: '6 pcs' })).toEqual({
      quantity: 6,
      unitType: 'Piece',
    });
  });

  it('prefers structured fields and formats the display unit', () => {
    const measure = resolveProductMeasure({
      quantity: 0.5,
      unit_type: 'Kg',
      unit: '250g',
    });

    expect(measure).toEqual({ quantity: 0.5, unitType: 'Kg' });
    expect(formatProductMeasure(measure.quantity, measure.unitType)).toBe('0.5 Kg');
  });

  it('does not guess a measurement for an unknown legacy label', () => {
    expect(resolveProductMeasure({ unit: 'family combo' })).toEqual({
      quantity: null,
      unitType: null,
    });
  });
});
