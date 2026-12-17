import { Router } from 'express';
import {
  listAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress,
} from '../controllers/address.controller.js';
import {
  addAddressRules, updateAddressRules, addressIdRule,
} from '../validators/address.validators.js';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);

router.get('/', listAddresses);
router.post('/', addAddressRules, validate, addAddress);
router.patch('/:addressId', updateAddressRules, validate, updateAddress);
router.delete('/:addressId', addressIdRule, validate, deleteAddress);
router.post('/:addressId/default', addressIdRule, validate, setDefaultAddress);

export default router;
