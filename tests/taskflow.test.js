const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/index');
const db = require('../src/database');

// 1. PRUEBA UNITARIA: validar prioridades permitidas
function validarPrioridad(priority) {
    const permitidas = ['alta', 'media', 'baja'];
    const limpia = (priority || '').toLowerCase();
    return permitidas.includes(limpia) ? limpia : 'media';
}

describe('Pruebas unitarias - TaskFlow', () => {
    test('Acepta prioridades válidas y asigna "media" si mandan algo raro', () => {
        expect(validarPrioridad('ALTA')).toBe('alta');
        expect(validarPrioridad('baja')).toBe('baja');
        expect(validarPrioridad('urgente_inventada')).toBe('media');
    });
});

// 2. PRUEBA FUNCIONAL: autenticación, roles y protección de rutas
describe('Pruebas funcionales de rutas - TaskFlow', () => {
    test('Rechaza petición a /api/tasks si no envían token (401)', async () => {
        const res = await request(app).get('/api/tasks');
        expect(res.statusCode).toBe(401);
    });

    test('Bloquea a un usuario con rol "user" en /api/admin/users (403)', async () => {
        const secreto = process.env.JWT_SECRET || 'clave_prueba_temporal';
        const tokenUsuario = jwt.sign(
            { id: 999, email: 'alumno@test.com', role: 'user' },
            secreto,
            { expiresIn: '1h' }
        );

        const res = await request(app)
            .get('/api/admin/users')
            .set('Authorization', `Bearer ${tokenUsuario}`);

        expect(res.statusCode).toBe(403);
    });
});

afterAll((done) => {
    db.end(() => done());
});