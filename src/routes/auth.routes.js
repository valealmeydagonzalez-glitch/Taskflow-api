const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');

// Registro de usuario nuevo (por defecto entra con rol 'user' :P)
router.post('/register', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password || password.length < 6) {
            return res.status(400).json({ error: 'Correo y contraseña (mínimo 6 caracteres) son obligatorios' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const role = 'user';

        db.query(
            'INSERT INTO users (email, password, role) VALUES (?, ?, ?)',
            [email.trim().toLowerCase(), hashedPassword, role],
            (err) => {
                if (err) {
                    return res.status(400).json({ error: 'El usuario ya existe o datos inválidos' });
                }
                res.status(201).json({ message: 'Usuario registrado con éxito', role });
            }
        );
    } catch (error) {
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Login y generación de token JWT (meter el rol dentro del token fue clave para los permisos)
router.post('/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Ingresa tu correo y contraseña' });
    }

    db.query('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()], async (err, results) => {
        if (err || results.length === 0) {
            return res.status(400).json({ error: 'Usuario o contraseña incorrectos' });
        }

        const user = results[0];
        const role = user.role || 'user';
        const validPassword = await bcrypt.compare(password, user.password);

        if (!validPassword) {
            return res.status(400).json({ error: 'Usuario o contraseña incorrectos' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({
            message: 'Login exitoso',
            token,
            user: { id: user.id, email: user.email, role }
        });
    });
});

module.exports = router;