import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import dentistsRouter from "./dentists";
import productsRouter from "./products";
import casesRouter from "./cases";
import portalRouter from "./portal";
import rxRouter from "./rx";
import invoicesRouter from "./invoices";
import dashboardRouter from "./dashboard";
import slaRouter from "./sla";
import notificationsRouter from "./notifications";
import devRouter from "./dev";
import labRouter from "./lab";
import shippingRouter from "./shipping";
import publicRouter from "./public";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(dentistsRouter);
router.use(productsRouter);
router.use(casesRouter);
router.use(portalRouter);
router.use(rxRouter);
router.use(invoicesRouter);
router.use(dashboardRouter);
router.use(slaRouter);
router.use(notificationsRouter);
router.use(devRouter);
router.use(labRouter);
router.use(shippingRouter);
router.use(publicRouter);

export default router;
