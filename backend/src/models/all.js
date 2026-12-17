/**
 * Phase 13: imports every model, so a script that is not the web server
 * (ensure-indexes, create-admin) still registers all of them with
 * Mongoose. tests/suites/deploy.test.js fails if a model file is added to
 * this folder but not listed here.
 */
import './Brand.js';
import './Cart.js';
import './Category.js';
import './Counter.js';
import './Coupon.js';
import './Order.js';
import './Product.js';
import './StockAdjustment.js';
import './User.js';
import './WebhookEvent.js';
import './Wishlist.js';
