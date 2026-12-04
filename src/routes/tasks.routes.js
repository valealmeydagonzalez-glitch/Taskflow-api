const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const db = require('../database');

// Revisar que venga el token JWT (separar 'Bearer ' del token dio guerra al principio :P)
function verificarToken(req, res, next) {
    const bearerHeader = req.headers['authorization'];
    if (!bearerHeader) {
        return res.status(401).json({ error: 'Token requerido' });
    }

    const parts = bearerHeader.split(' ');
    const token = parts.length === 2 && parts[0] === 'Bearer' ? parts[1] : bearerHeader;

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(401).json({ error: 'Token inválido o expirado' });
        }
        req.user = decoded;
        next();
    });
}

// Revisar si el usuario tiene un rol permitido (ej. 'admin')
function verificarRol(...rolesPermitidos) {
    return (req, res, next) => {
        const rolUsuario = req.user?.role || 'user';
        if (!rolesPermitidos.includes(rolUsuario)) {
            return res.status(403).json({ error: 'No tienes permisos para realizar esta acción' });
        }
        next();
    };
}

// Crear tarea
router.post('/tasks', verificarToken, (req, res) => {
    const { title, description, priority, completed } = req.body;
    const userId = req.user.id;

    if (!title || !title.trim()) {
        return res.status(400).json({ error: 'El título de la tarea es obligatorio' });
    }

    const prio = ['alta', 'media', 'baja'].includes((priority || '').toLowerCase())
        ? priority.toLowerCase()
        : 'media';
    const done = completed ? 1 : 0;

    db.query(
        'INSERT INTO tasks (title, description, priority, completed, user_id) VALUES (?, ?, ?, ?, ?)',
        [title.trim(), (description || '').trim(), prio, done, userId],
        (err, result) => {
            if (err) return res.status(500).json({ error: 'Error al crear la tarea' });
            res.status(201).json({ message: 'Tarea creada con éxito', taskId: result.insertId });
        }
    );
});

// Obtener tareas (las propias, o todas si es admin y manda ?all=true)
router.get('/tasks', verificarToken, (req, res) => {
    const userId = req.user.id;
    const isAdmin = req.user.role === 'admin';
    const verTodas = req.query.all === 'true' && isAdmin;

    const sql = verTodas
        ? 'SELECT tasks.*, users.email AS owner_email FROM tasks LEFT JOIN users ON tasks.user_id = users.id ORDER BY tasks.id DESC'
        : 'SELECT * FROM tasks WHERE user_id = ? ORDER BY id DESC';
    const params = verTodas ? [] : [userId];

    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al obtener las tareas' });
        res.json(results);
    });
});

// Ruta exclusiva para 'admin'
router.get('/admin/users', verificarToken, verificarRol('admin'), (req, res) => {
    db.query('SELECT id, email, role FROM users ORDER BY id ASC', (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al consultar usuarios' });
        res.json(results);
    });
});

// Actualizar tarea
router.put('/tasks/:id', verificarToken, (req, res) => {
    const { title, description, priority, completed } = req.body;
    const taskId = req.params.id;
    const userId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!title || !title.trim()) {
        return res.status(400).json({ error: 'El título de la tarea es obligatorio' });
    }

    const prio = ['alta', 'media', 'baja'].includes((priority || '').toLowerCase())
        ? priority.toLowerCase()
        : 'media';
    const done = completed ? 1 : 0;

    const sql = isAdmin
        ? 'UPDATE tasks SET title = ?, description = ?, priority = ?, completed = ? WHERE id = ?'
        : 'UPDATE tasks SET title = ?, description = ?, priority = ?, completed = ? WHERE id = ? AND user_id = ?';
    const params = isAdmin
        ? [title.trim(), (description || '').trim(), prio, done, taskId]
        : [title.trim(), (description || '').trim(), prio, done, taskId, userId];

    db.query(sql, params, (err, result) => {
        if (err) return res.status(500).json({ error: 'Error al actualizar la tarea' });
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Tarea no encontrada o sin permiso' });
        res.json({ message: 'Tarea actualizada con éxito' });
    });
});

// Eliminar tarea (esperar a que no rompa si el id no existe costó un par de pruebas :P)
router.delete('/tasks/:id', verificarToken, (req, res) => {
    const taskId = req.params.id;
    const userId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    const sql = isAdmin
        ? 'DELETE FROM tasks WHERE id = ?'
        : 'DELETE FROM tasks WHERE id = ? AND user_id = ?';
    const params = isAdmin ? [taskId] : [taskId, userId];

    db.query(sql, params, (err, result) => {
        if (err) return res.status(500).json({ error: 'Error al eliminar la tarea' });
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Tarea no encontrada o sin permiso' });
        res.json({ message: 'Tarea eliminada con éxito' });
    });
});

module.exports = router;