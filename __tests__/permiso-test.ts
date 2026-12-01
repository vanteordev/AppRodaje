import { categoryInfo, countFields, fuelFromText, parsePermiso } from '@/lib/rules/permiso';
import { brandFromVin, isValidVin, normalizePlate, normalizeVin } from '@/lib/rules/vin';

describe('bastidor y matrícula', () => {
  test('VIN', () => {
    expect(isValidVin('WVWZZZ1KZAW123456')).toBe(true);
    expect(isValidVin('WVWZZZ1KZAW12345')).toBe(false);
    expect(normalizeVin('wvw zzz 1kz aw12345 6')).toBe('WVWZZZ1KZAW123456');
    expect(normalizeVin('VSSZZZ6JZOR123456')).toBe('VSSZZZ6JZ0R123456');
    expect(brandFromVin('VSSZZZ6JZ0R123456')).toBe('Seat');
    expect(brandFromVin('XXX')).toBeNull();
  });
  test('matrícula', () => {
    expect(normalizePlate('1234-bcd')).toBe('1234 BCD');
    expect(normalizePlate('c1234bcd')).toBe('C 1234 BCD');
    expect(normalizePlate('M-1234-AB')).toBe('M 1234 AB');
  });
});

describe('lectura del permiso de circulación', () => {
  test('permiso típico (texto del OCR por líneas)', () => {
    const lines = [
      'REINO DE ESPAÑA',
      'PERMISO DE CIRCULACIÓN',
      'A 1234 BCD',
      'B 15.03.2018',
      'C.1 GARCIA LOPEZ JUAN',
      'D.1 VOLKSWAGEN',
      'D.2 AU 1.5 TSI',
      'D.3 GOLF',
      'E WVWZZZAUZJW123456',
      'J M1',
      'P.1 1498',
      'P.2 110',
      'P.3 GASOLINA',
      'I 15.03.2018',
    ];
    const d = parsePermiso(lines);
    expect(d).toMatchObject({
      plate: '1234 BCD',
      firstRegistration: '2018-03-15',
      brand: 'Volkswagen',
      model: 'GOLF',
      version: 'AU 1.5 TSI',
      vin: 'WVWZZZAUZJW123456',
      itvCategory: 'M1',
      type: 'turismo',
      cc: 1498,
      powerKw: 110,
      fuel: 'gasolina',
    });
    expect(countFields(d)).toBeGreaterThanOrEqual(10);
    // El titular no se lee
    expect(JSON.stringify(d)).not.toContain('GARCIA');
  });

  test('etiquetas en una línea y el valor en la siguiente; moto', () => {
    const d = parsePermiso(['(A)', '5678 KLM', '(D.1)', 'YAMAHA', '(J)', 'L3e-A2', '(P.3)', 'GASOLINA', 'fecha 02/04/2021']);
    expect(d.plate).toBe('5678 KLM');
    expect(d.brand).toBe('Yamaha');
    expect(d.type).toBe('moto');
    expect(d.itvCategory).toBe('L');
    expect(d.firstRegistration).toBe('2021-04-02');
  });

  test('sin texto no se inventa nada', () => {
    expect(countFields(parsePermiso([]))).toBe(0);
    expect(countFields(parsePermiso(['hola', 'nada que ver']))).toBe(0);
  });

  test('combustible y categoría', () => {
    expect(fuelFromText('GASOIL')).toBe('diesel');
    expect(fuelFromText('ELÉCTRICO')).toBe('electrico');
    expect(fuelFromText('HIBRIDO GASOLINA/ELECTRICO')).toBe('hibrido');
    expect(categoryInfo('N1')).toEqual({ itvCategory: 'N1', type: 'furgoneta' });
    expect(categoryInfo('L1e-B')).toEqual({ itvCategory: 'L1e', type: 'ciclomotor' });
    expect(categoryInfo('L6e')).toEqual({ itvCategory: 'L', type: 'quad' });
  });
});
