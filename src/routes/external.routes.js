const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Misma revisión de token para proteger la ruta de API externa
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

// Consultar API externa con timeout y respaldo por si se cae el internet o la API :P
router.get('/external-tip', verificarToken, async (req, res) => {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);

        const response = await fetch('https://api.adviceslip.com/advice', {
            signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
            throw new Error(`Respuesta externa inválida: ${response.status}`);
        }

        const data = await response.json();
        res.json({
            source: 'AdviceSlip API',
            advice: data?.slip?.advice || 'Divide tus tareas grandes en pasos pequeños.'
        });
    } catch (error) {
        res.status(200).json({
            source: 'Respaldo local (API externa no disponible)',
            advice: 'Empieza por la tarea más importante y mantén un ritmo constante.',
            warning: 'No se pudo contactar al servicio externo en este momento'
        });
    }
});

module.exports = router;