import { createApproval } from "./approval.js";
import { validateMovement } from "./validate-movement.js";
import express from "express";
import { readFile } from "node:fs/promises";
import { authenticate } from "../auth.js";
import { ApiError } from "../api-client.js";
import { runAgent } from "./core.js";

const activeUsers = new Set();

export function registerAgentRoute(app) {
  app.post(
    "/api/ai/chat",
    express.json({ limit: "16kb", inflate: false }),
    async (req, res) => {
      let userId;
      let acquired = false;

      try {
        const origin = req.get("origin");
        const origins = (
          process.env.MCP_ALLOWED_ORIGINS || ""
        ).split(",").map(s => s.trim()).filter(Boolean);

        if (origin && !origins.includes(origin)) {
          return res.status(403).json({
            error: "Origin not allowed"
          });
        }

        const context = await authenticate(
          req.get("authorization")
        );

        const user = context.user;

        const allowedCompany = Number(
          process.env.AI_ALLOWED_COMPANY_ID || 0
        );

        if (
          !allowedCompany ||
          Number(user.company_id) !== allowedCompany
        ) {
          return res.status(403).json({
            error: "AI Assistant is currently available for the demo company only"
          });
        }

        const message = req.body?.message;

        if (
          typeof message !== "string" ||
          !message.trim() ||
          message.length > 2000
        ) {
          return res.status(400).json({
            error: "Enter a message between 1 and 2000 characters"
          });
        }

        userId = user.id;

        if (activeUsers.has(userId) || activeUsers.size >= 2) {
          return res.status(429).json({
            error: "Assistant is busy. Please try again shortly."
          });
        }

        activeUsers.add(userId);
        acquired = true;

        const apiKey = (
          await readFile(
            process.env.GEMINI_API_KEY_FILE ||
            "/run/secrets/gemini.key",
            "utf8"
          )
        ).trim();

        const result = await runAgent({
          token: context.token,
          apiKey,
          message: message.trim(),
          allowWriteProposal:
            user.role === "admin" &&
            Number(user.company_id) ===
              Number(process.env.MCP_WRITE_COMPANY_ID || 0)
        });

        console.log(JSON.stringify({
          event: "ai_agent_request",
          userId,
          status: "success",
          toolCalls: result.trace.length
        }));

        if (result.proposal) {
          const validated = await validateMovement(
            context,
            result.proposal
          );

          const approval = createApproval(
            context,
            validated.args
          );

          delete result.proposal;

          result.approval = {
            ...approval,
            warehouseName: validated.warehouseName,
            productName: validated.productName
          };
        }

        res.json(result);

      } catch (error) {
        const status = error instanceof ApiError
          ? error.status : 503;

        console.log(JSON.stringify({
          event: "ai_agent_request",
          userId,
          status: "error",
          code: status
        }));

        res.status(status).json({
          error: status === 401
            ? "Authentication required"
            : status === 403
            ? "Access denied"
            : "AI Assistant temporarily unavailable"
        });

      } finally {
        if (acquired) activeUsers.delete(userId);
      }
    }
  );
}
