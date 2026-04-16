import { Router, type IRouter } from "express";
import healthRouter from "./health";
import searchRouter from "./search";
import proxyRouter from "./proxy";
import downloadsRouter from "./downloads";
import subtitlesRouter from "./subtitles";

const router: IRouter = Router();

router.use(healthRouter);
router.use(searchRouter);
router.use(proxyRouter);
router.use(downloadsRouter);
router.use(subtitlesRouter);

export default router;
