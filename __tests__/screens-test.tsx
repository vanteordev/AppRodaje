import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Home from '@/app/(tabs)/inicio';
import Garage from '@/app/(tabs)/garaje';
import EditVehicle from '@/app/vehiculo/editar';
import VehicleScreen from '@/app/vehiculo/[id]';
import KmScreen from '@/app/km';
import Papers from '@/app/papeles/[id]';
import { listReadings } from '@/db/records';
import { createVehicle, listVehicles } from '@/db/vehicles';
import { setPremium } from '@/lib/subscription';
import { createTestDb, type TestDb } from '../test-utils/sqlite';
import { vehicleInput } from '../test-utils/fixtures';
import { renderScreen, resetNativeMocks, setTestDb, setTestParams } from '../test-utils/screen';

let db: TestDb;
beforeEach(async () => {
  jest.clearAllMocks();
  resetNativeMocks();
  db = await createTestDb();
  setTestDb(db);
});

test('Inicio sin vehículos invita a añadir el primero', async () => {
  await renderScreen(<Home />);
  await screen.findByText('Añade tu primer vehículo');
  await fireEvent.press(screen.getByText('Añadir vehículo'));
  expect(router.push).toHaveBeenCalledWith('/vehiculo/editar');
});

test('alta de un vehículo a mano', async () => {
  setTestParams({ primero: '1' });
  await renderScreen(<EditVehicle />);
  await fireEvent.press(screen.getByText('Moto'));
  await fireEvent.changeText(screen.getByPlaceholderText('Nombre'), 'La Yamaha');
  await fireEvent.changeText(screen.getAllByPlaceholderText('dd/mm/aaaa')[0], '02/04/2021');
  await fireEvent.changeText(screen.getByPlaceholderText('23.450'), '12000');
  await act(async () => {
    await fireEvent.press(screen.getByText('Guardar vehículo'));
  });
  await waitFor(() => expect(router.replace).toHaveBeenCalled());
  const [v] = await listVehicles(db);
  expect(v).toMatchObject({ name: 'La Yamaha', type: 'moto', itvCategory: 'L', firstRegistration: '2021-04-02', finalDrive: 'cadena' });
  expect((await listReadings(db, v.id))[0].km).toBe(12000);
  expect(db.count('tasks')).toBeGreaterThan(5);
});

test('sin nombre no se guarda', async () => {
  await renderScreen(<EditVehicle />);
  await act(async () => {
    await fireEvent.press(screen.getByText('Guardar vehículo'));
  });
  expect(screen.getByText('Ponle un nombre para reconocerlo.')).toBeTruthy();
  expect(db.count('vehicles')).toBe(0);
});

test('la versión gratuita admite un vehículo; el segundo lleva a premium', async () => {
  await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-11-01' });
  await renderScreen(<Garage />);
  await screen.findByText('El Golf');
  await fireEvent.press(screen.getByLabelText('Añadir vehículo'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/suscripcion', params: { motivo: 'vehiculos' } });
});

test('con premium se pueden añadir más', async () => {
  await setPremium(db, 'anual');
  await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-11-01' });
  await renderScreen(<Garage />);
  await screen.findByText('El Golf');
  await act(async () => {});
  await fireEvent.press(screen.getByLabelText('Añadir vehículo'));
  expect(router.push).toHaveBeenCalledWith('/vehiculo/editar');
});

test('ficha del vehículo con su plan y sus papeles', async () => {
  const id = await createVehicle(db, vehicleInput(), { km: 1000, today: '2026-11-01' });
  setTestParams({ id });
  await renderScreen(<VehicleScreen />);
  await screen.findByText('Aceite y filtro de aceite');
  expect(screen.getByText('Correa de distribución y bomba de agua')).toBeTruthy();
  expect(screen.getByText('ITV')).toBeTruthy();
  expect(screen.getByText('1234 BCD')).toBeTruthy();
});

test('papeles: ITV calculada, distintivo y V16', async () => {
  const id = await createVehicle(db, vehicleInput({ firstRegistration: '2018-03-15' }), { km: 1000, today: '2026-11-01' });
  setTestParams({ id });
  await renderScreen(<Papers />);
  await screen.findByText('Distintivo ambiental');
  expect(screen.getByText('C (verde)')).toBeTruthy();
  expect(screen.getByText('Baliza V16 conectada')).toBeTruthy();
  expect(screen.getByText(/Turismos: la primera a los 4 años/)).toBeTruthy();
});

test('actualizar los km y rechazar una lectura menor', async () => {
  const id = await createVehicle(db, vehicleInput(), { km: 20000, today: '2026-11-01' });
  await renderScreen(<KmScreen />);
  const input = await screen.findByLabelText('Km de El Golf');
  await fireEvent.changeText(input, '19000');
  await act(async () => {
    await fireEvent.press(screen.getByText('Guardar'));
  });
  expect(screen.getByText(/Es menos de lo que marcaba/)).toBeTruthy();
  await fireEvent.changeText(input, '20500');
  await act(async () => {
    await fireEvent.press(screen.getByText('Guardar'));
  });
  expect((await listReadings(db, id))[0].km).toBe(20500);
  expect(router.back).toHaveBeenCalled();
});
