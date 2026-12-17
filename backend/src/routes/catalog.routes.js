import { Router } from 'express';
import { listBrands, listCategories } from '../controllers/catalog.controller.js';

export const brandRouter = Router();
brandRouter.get('/', listBrands);

export const categoryRouter = Router();
categoryRouter.get('/', listCategories);