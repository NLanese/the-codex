// Glyphlings private online rooms. All the logic lives in server/helpers/glyphlingsRooms.mjs.
import prisma from "../../../../prisma/prismaDB";
import { handleRoomRequest } from "../../../../server/helpers/glyphlingsRooms.mjs";

export default function handler(req, res) {
    return handleRoomRequest(prisma, req, res);
}
