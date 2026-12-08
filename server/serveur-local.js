// Serveur de développement : les pages (public/) et l'API sur le même port, comme sur Vercel.
import express from 'express';
import { creerApp } from './app.js';
import { CSP } from './securite.js';
import { config } from './config.js';

const app = creerApp();
app.use((_req, res, next) => { res.set('Content-Security-Policy', CSP); next(); });
app.use('/photos', express.static(config.dossierLocal));
app.use(express.static(new URL('../public/', import.meta.url).pathname, { extensions: ['html'] }));
const port = Number(process.env.PORT || 8080);
app.listen(port, () => console.log(`allbusiness224 : http://localhost:${port}`));
