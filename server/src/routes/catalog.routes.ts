import { Router } from 'express';
import * as c from '../controllers/catalog.controller';
import { authenticate, requireRole } from '../middlewares/auth';

const admin = [authenticate, requireRole('ADMIN')];

export const movieRoutes = Router();
movieRoutes.get('/', c.listMovies);
movieRoutes.get('/filters', c.movieFilters);
movieRoutes.get('/:id', c.getMovie);
movieRoutes.post('/', ...admin, c.createMovie);
movieRoutes.patch('/:id', ...admin, c.updateMovie);
movieRoutes.delete('/:id', ...admin, c.deleteMovie);

export const theatreRoutes = Router();
theatreRoutes.get('/', c.listTheatres);
theatreRoutes.get('/:id', c.getTheatre);
theatreRoutes.post('/', ...admin, c.createTheatre);
theatreRoutes.patch('/:id', ...admin, c.updateTheatre);
theatreRoutes.delete('/:id', ...admin, c.deleteTheatre);
theatreRoutes.post('/:id/screens', ...admin, c.createScreen);

export const screenRoutes = Router();
screenRoutes.get('/:id/seats', c.screenSeats);
screenRoutes.patch('/:id', ...admin, c.renameScreen);
screenRoutes.delete('/:id', ...admin, c.deleteScreen);

export const showRoutes = Router();
showRoutes.get('/', c.listShows);
showRoutes.get('/:id', c.getShow);
showRoutes.post('/', ...admin, c.createShow);
showRoutes.patch('/:id', ...admin, c.updateShow);
showRoutes.delete('/:id', ...admin, c.deleteShow);
