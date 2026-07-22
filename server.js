const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Autorise Express à lire le format JSON envoyé par le frontend
app.use(express.json());

// Sert les fichiers du dossier 'public' (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, 'public')));

// Connexion / Création automatique de la base de données SQLite
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) {
        console.error("Erreur de connexion SQLite :", err.message);
    } else {
        console.log("Connecté à la base de données SQLite.");
        // Création de la table 'commandes' si elle n'existe pas
        db.run(`CREATE TABLE IF NOT EXISTS commandes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom TEXT NOT NULL,
            telephone TEXT NOT NULL,
            articles TEXT NOT NULL, -- On stockera ici les plats sous forme de texte
            total INTEGER NOT NULL,
            date TEXT DEFAULT CURRENT_TIMESTAMP
        )`);
    }
});

// Route API : Enregistrement de la commande dans la base de données
app.post('/api/commande', (req, res) => {
    const { nom, telephone, articles, total } = req.body;

    if (!nom || !telephone || !articles || !total) {
        return res.status(400).json({ error: "Données de commande incomplètes." });
    }

    const sql = `INSERT INTO commandes (nom, telephone, articles, total) VALUES (?, ?, ?, ?)`;
    
    db.run(sql, [nom, telephone, articles, total], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        // On renvoie l'ID généré pour la commande
        res.status(201).json({ success: true, id: this.lastID });
    });
});

// Lancement du serveur
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});