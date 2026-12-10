import { Request, Response } from 'express';
import { idParam } from '../lib/http';
import * as movies from '../services/movie.service';
import * as theatres from '../services/theatre.service';
import * as shows from '../services/show.service';

// Movies
export const listMovies = async (req: Request, res: Response) => {
  res.json(await movies.list(movies.movieQuery.parse(req.query)));
};
export const movieFilters = async (_req: Request, res: Response) => {
  res.json({ data: await movies.filters() });
};
export const getMovie = async (req: Request, res: Response) => {
  res.json({ data: await movies.get(idParam(req)) });
};
export const createMovie = async (req: Request, res: Response) => {
  res.status(201).json({ data: await movies.create(movies.movieSchema.parse(req.body)) });
};
export const updateMovie = async (req: Request, res: Response) => {
  res.json({ data: await movies.update(idParam(req), movies.movieSchema.partial().parse(req.body)) });
};
export const deleteMovie = async (req: Request, res: Response) => {
  await movies.remove(idParam(req));
  res.status(204).end();
};

// Theatres & screens
export const listTheatres = async (req: Request, res: Response) => {
  res.json(await theatres.list(theatres.theatreQuery.parse(req.query)));
};
export const getTheatre = async (req: Request, res: Response) => {
  res.json({ data: await theatres.get(idParam(req)) });
};
export const createTheatre = async (req: Request, res: Response) => {
  res.status(201).json({ data: await theatres.create(theatres.theatreSchema.parse(req.body)) });
};
export const updateTheatre = async (req: Request, res: Response) => {
  res.json({ data: await theatres.update(idParam(req), theatres.theatreSchema.partial().parse(req.body)) });
};
export const deleteTheatre = async (req: Request, res: Response) => {
  await theatres.remove(idParam(req));
  res.status(204).end();
};
export const createScreen = async (req: Request, res: Response) => {
  res
    .status(201)
    .json({ data: await theatres.createScreen(idParam(req), theatres.screenSchema.parse(req.body)) });
};
export const renameScreen = async (req: Request, res: Response) => {
  const { name } = theatres.theatreSchema.pick({ name: true }).parse(req.body);
  res.json({ data: await theatres.renameScreen(idParam(req), name) });
};
export const screenSeats = async (req: Request, res: Response) => {
  res.json({ data: await theatres.screenSeats(idParam(req)) });
};
export const deleteScreen = async (req: Request, res: Response) => {
  await theatres.removeScreen(idParam(req));
  res.status(204).end();
};

// Shows
export const listShows = async (req: Request, res: Response) => {
  res.json(await shows.list(shows.showQuery.parse(req.query)));
};
export const getShow = async (req: Request, res: Response) => {
  res.json({ data: await shows.get(idParam(req)) });
};
export const createShow = async (req: Request, res: Response) => {
  res.status(201).json({ data: await shows.create(shows.showSchema.parse(req.body)) });
};
export const updateShow = async (req: Request, res: Response) => {
  res.json({ data: await shows.update(idParam(req), shows.showSchema.partial().parse(req.body)) });
};
export const deleteShow = async (req: Request, res: Response) => {
  await shows.remove(idParam(req));
  res.status(204).end();
};
