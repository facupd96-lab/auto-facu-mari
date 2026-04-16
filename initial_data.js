// Auto-generated initial data
// Vehicle: $43,553,054 total
// Split: 50% Facu / 50% Mari
const INITIAL_DATA = [
    {
        id: 1,
        fecha: '2025-04-01',
        descripcion: 'Aporte compra vehículo (1)',
        quienPago: 'Mari',
        monto: 13000000,
        categoria: 'compra',
        notas: 'Primer aporte para la compra del auto 0km'
    },
    {
        id: 2,
        fecha: '2025-04-01',
        descripcion: 'Aporte compra vehículo (2)',
        quienPago: 'Mari',
        monto: 9000000,
        categoria: 'compra',
        notas: 'Segundo aporte para la compra del auto 0km'
    },
    {
        id: 3,
        fecha: '2025-04-01',
        descripcion: 'Sellado de inscripción',
        quienPago: 'Mari',
        monto: 711255,
        categoria: 'sellado',
        notas: 'Sellado de inscripción del vehículo'
    },
    {
        id: 4,
        fecha: '2025-04-01',
        descripcion: 'Sellado de inscripción (2)',
        quienPago: 'Mari',
        monto: 210000,
        categoria: 'sellado',
        notas: 'Segundo sellado de inscripción'
    }
];

// Installment plans configuration
const INSTALLMENT_PLANS = {
    'prestamo': {
        nombre: 'Préstamo Auto',
        totalOriginal: 15000000,
        cuotas: 18,
        cuotaBase: 833333.33, // 15M / 18
        descripcionCuota: 'Cuota Préstamo Auto',
        nota: 'La primera cuota puede tener un costo extra'
    },
    'tarjeta-monica': {
        nombre: 'Tarjeta Mónica',
        totalOriginal: 4172000, // 4M auto + 172K chapón
        cuotas: 6,
        cuotaBase: 695333.33, // 4172000 / 6
        descripcionCuota: 'Cuota Tarjeta Mónica',
        nota: 'Incluye $4.000.000 del auto + $172.000 del chapón'
    },
    'tarjeta-eli': {
        nombre: 'Tarjeta Eli',
        totalOriginal: 2553054,
        cuotas: 6,
        cuotaBase: 425509, // 2553054 / 6
        descripcionCuota: 'Cuota Tarjeta Eli',
        nota: '$2.553.054 en 6 cuotas sin interés'
    }
};
