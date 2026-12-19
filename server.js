const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const validator = require('validator');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { body, validationResult } = require('express-validator');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Désactive l'en-tête x-powered-by
app.disable('x-powered-by');
// Si le site est derrière un proxy (Heroku, Nginx...)
app.set('trust proxy', true);

// Configuration Helmet (headers de sécurité)
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "https://cdnjs.cloudflare.com", "'unsafe-inline'"],
            scriptSrcAttr: ["'unsafe-inline'"],
            styleSrc: ["'self'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com", "'unsafe-inline'"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            imgSrc: ["'self'", 'data:'],
            connectSrc: ["'self'", 'https://api.whatsapp.com']
        }
    },
    referrerPolicy: { policy: 'no-referrer' }
}));

// HSTS
app.use(helmet.hsts({ maxAge: 63072000, preload: true }));

// CORS: restreindre en production en mettant ALLOWED_ORIGIN
app.use(cors({
    origin: process.env.ALLOWED_ORIGIN || true,
    methods: ['GET', 'POST'],
    optionsSuccessStatus: 204
}));

// Limiter les requêtes globalement (max 50 par 15 minutes)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    message: "Trop de requêtes, veuillez réessayer plus tard"
});
app.use(limiter);

// Limiter la taille des requêtes
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// Servir les fichiers statiques (ne pas exposer la DB ni fichiers sensibles)
app.use(express.static(path.join(__dirname, 'Public')));

// Base de données SQLite (chemin configurable)
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'database.db');
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error("Erreur de connexion SQLite :", err.message);
    } else {
        console.log("Connecté à la base de données SQLite.");
    }
});

// Sécuriser SQLite avec quelques pragmas utiles
db.serialize(() => {
    db.run("PRAGMA foreign_keys = ON");
    db.run("PRAGMA journal_mode = WAL");
});

// Création de la table si nécessaire
db.run(`CREATE TABLE IF NOT EXISTS commandes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom TEXT NOT NULL,
    telephone TEXT NOT NULL,
    articles TEXT NOT NULL,
    total INTEGER NOT NULL,
    date TEXT DEFAULT CURRENT_TIMESTAMP
)`);

// Route API : Enregistrement de la commande avec validation côté serveur
app.post('/api/commande', [
    body('nom').isLength({ min: 1, max: 100 }).trim().escape(),
    body('telephone').custom((value) => {
        // Autoriser les téléphones nationaux/internationaux numériques
        if (!validator.isMobilePhone(value, 'any')) {
            throw new Error('Numéro de téléphone invalide');
        }
        return true;
    }),
    body('articles').isLength({ min: 1, max: 5000 }).trim().escape(),
    body('total').isInt({ gt: 0, lt: 1000000 })
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    // Les valeurs sont déjà nettoyées par express-validator
    const { nom, telephone, articles, total } = req.body;

    const sql = `INSERT INTO commandes (nom, telephone, articles, total) VALUES (?, ?, ?, ?)`;
    db.run(sql, [nom, telephone.replace(/\D/g, '').substring(0, 20), articles, parseInt(total, 10)], function(err) {
        if (err) {
            console.error('Erreur DB:', err.message);
            return res.status(500).json({ error: "Erreur serveur" });
        }
        res.status(201).json({ success: true, id: this.lastID });
    });
});

// Catch-all 404 JSON
app.use((req, res) => {
    res.status(404).json({ error: "Route non trouvée" });
});

// Error handler (ne pas divulguer de détails en production)
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Erreur interne' });
});

app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
