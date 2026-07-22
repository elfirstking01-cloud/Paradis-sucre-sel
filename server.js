const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const validator = require('validator');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ Sécurité des headers HTTP
app.use(helmet());

// ✅ Limiter les requêtes (max 50 par 15 minutes)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    message: "Trop de requêtes, veuillez réessayer plus tard"
});

app.use('/api/', limiter);

// ✅ Limiter la taille des requêtes
app.use(express.json({ limit: '10kb' }));

// Sert les fichiers du dossier 'public'
app.use(express.static(path.join(__dirname, 'public')));

// Connexion à la base de données SQLite
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) {
        console.error("Erreur de connexion SQLite :", err.message);
    } else {
        console.log("Connecté à la base de données SQLite.");
        db.run(`CREATE TABLE IF NOT EXISTS commandes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            telephone TEXT NOT NULL,
            articles TEXT NOT NULL,
            total INTEGER NOT NULL,
            date TEXT DEFAULT CURRENT_TIMESTAMP
        )`);
    }
});

// ✅ Route API : Enregistrement de la commande avec validation
app.post('/api/commande', (req, res) => {
    const { nom, telephone, articles, total } = req.body;

    // ✅ Validation stricte
    if (!nom || !telephone || !articles || !total) {
        return res.status(400).json({ error: "Données incomplètes" });
    }

    // ✅ Valider le format du téléphone
    if (!validator.isMobilePhone(telephone, 'any', { strictMode: false })) {
        return res.status(400).json({ error: "Numéro de téléphone invalide" });
    }

    // ✅ Valider le total (doit être un nombre positif)
    if (typeof total !== 'number' || total <= 0 || total > 1000000) {
        return res.status(400).json({ error: "Montant invalide" });
    }

    // ✅ Nettoyer et limiter les données
    const nomSafe = validator.escape(nom).substring(0, 100);
    const telephoneSafe = telephone.replace(/\D/g, '').substring(0, 20);
    const articlesSafe = validator.escape(articles).substring(0, 5000);

    const sql = `INSERT INTO commandes (nom, telephone, articles, total) VALUES (?, ?, ?, ?)`;
    
    db.run(sql, [nomSafe, telephoneSafe, articlesSafe, total], function(err) {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Erreur serveur" });
        }
        res.status(201).json({ success: true, id: this.lastID });
    });
});

// ✅ Gestion des erreurs 404
app.use((req, res) => {
    res.status(404).json({ error: "Route non trouvée" });
});

// Lancement du serveur
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});