// backend/src/controllers/authController.js
const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Registro de usuario (inicialmente para el administrador)
exports.registerUser = async (req, res) => {
    console.log('¡Petición de registro de usuario recibida!'); // <-- AÑADE ESTA LÍNEA
    console.log('Cuerpo de la petición (req.body):', req.body); // <-- Y ESTA OTRA
    const { nombre_usuario, password } = req.body;

    if (!nombre_usuario || !password) {
        return res.status(400).json({ msg: 'Por favor, ingrese todos los campos.' });
    }

    try {
        // Verificar si ya existe un usuario (opcional: solo permitir un admin inicial)
        const [existingUsers] = await pool.query('SELECT * FROM usuarios WHERE nombre_usuario = ?', [nombre_usuario]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ msg: 'El nombre de usuario ya existe.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Por defecto, el primer usuario podria ser 'admin' o puedes tener una logica de roles mas compleja
        // Para este sistema, el registro inicial se usa para el administrador principal.
        const rol = 'admin'; // Asignar 'admin' al usuario registrado por esta ruta.

        await pool.query('INSERT INTO usuarios (nombre_usuario, password, rol) VALUES (?, ?, ?)',
            [nombre_usuario, hashedPassword, rol]
        );

        res.status(201).json({ msg: 'Usuario registrado exitosamente.' });

    } catch (error) {
        console.error('Error al registrar usuario:', error.message, error.code);
        res.status(500).send('Error del servidor al registrar usuario.');
    }
};

// Login de usuario
exports.loginUser = async (req, res) => {
    const { nombre_usuario, password } = req.body;

    if (!nombre_usuario || !password) {
        return res.status(400).json({ msg: 'Por favor, ingrese nombre de usuario y contraseña.' });
    }

    try {
        const [users] = await pool.query('SELECT * FROM usuarios WHERE nombre_usuario = ?', [nombre_usuario]);
        if (users.length === 0) {
            return res.status(400).json({ msg: 'Credenciales invalidas.' });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(400).json({ msg: 'Credenciales invalidas.' });
        }

        // Generar JWT
        const payload = {
            user: {
                id: user.id,
                rol: user.rol,
                nombre_usuario: user.nombre_usuario
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '1h' }, // Token expira en 1 hora
            (err, token) => {
                if (err) throw err;
                res.json({ token, user: { id: user.id, nombre_usuario: user.nombre_usuario, rol: user.rol } });
            }
        );

    } catch (error) {
        console.error('Error en el login:', error.message, error.code);
        res.status(500).send('Error del servidor al iniciar sesion.');
    }
};

// Obtener perfil del usuario logueado
exports.getProfile = async (req, res) => {
    try {
        // req.user viene del middleware verifyToken
        const [users] = await pool.query('SELECT id, nombre_usuario, rol, fecha_creacion FROM usuarios WHERE id = ?', [req.user.id]);
        if (users.length === 0) {
            return res.status(404).json({ msg: 'Perfil de usuario no encontrado.' });
        }
        res.json(users[0]);
    } catch (error) {
        console.error('Error al obtener perfil:', error.message, error.code);
        res.status(500).send('Error del servidor al obtener perfil.');
    }
};
