import pool from "../config/db.js";

export async function applyForOrganizer(req, res) {
    const { organization_name: rawOrganizationName, reason: rawReason } = req.body ?? {};

    if (typeof rawOrganizationName !== "string" || typeof rawReason !== "string") {
        return res.status(400).json({
            error: "organization_name and reason must be strings",
        });
    }

    const organizationName = rawOrganizationName.trim();
    const reason = rawReason.trim();

    if (!organizationName || !reason) {
        return res.status(400).json({
            error: "organization_name and reason are required",
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO organizer_requests (user_id, organization_name, reason)
             VALUES ($1, $2, $3)
             RETURNING id, user_id, organization_name, reason, status, created_at`,
            [req.user.userId, organizationName, reason]
        );

        return res.status(201).json({
            message: "Organizer request submitted",
            request: result.rows[0],
        });
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({
                error: "You already have a pending organizer request",
            });
        }
        console.error("Apply organizer error:", err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function getMyRequests(req, res) {
    try {
        const result = await pool.query(
            `SELECT id, organization_name, reason, status, admin_note, reviewed_at, created_at
             FROM organizer_requests
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.user.userId]
        );

        return res.status(200).json({ requests: result.rows });
    } catch (err) {
        console.error("Get my requests error:", err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function listRequests(req, res) {
    const rawStatus = req.query?.status;
    let statusFilter = null;

    if (rawStatus !== undefined) {
        if (typeof rawStatus !== "string") {
            return res
                .status(400)
                .json({ error: "Invalid status filter. Use PENDING, APPROVED, or REJECTED" });
        }
        statusFilter = rawStatus.trim().toUpperCase();
        const validStatuses = ["PENDING", "APPROVED", "REJECTED"];
        if (!validStatuses.includes(statusFilter)) {
            return res
                .status(400)
                .json({ error: "Invalid status filter. Use PENDING, APPROVED, or REJECTED" });
        }
    }

    try {
        let query = `
            SELECT r.id, r.user_id, u.name AS user_name, u.email AS user_email,
                   r.organization_name, r.reason, r.status, r.admin_note,
                   r.reviewed_by, r.reviewed_at, r.created_at
            FROM organizer_requests r
            JOIN users u ON r.user_id = u.id
        `;
        const params = [];
        if (statusFilter) {
            query += `WHERE r.status = $1 ORDER BY r.created_at ASC`;
            params.push(statusFilter);
        } else {
            query += `ORDER BY r.created_at DESC`;
        }

        const result = await pool.query(query, params);
        return res.status(200).json({ requests: result.rows });
    } catch (err) {
        console.error("List organizer requests error:", err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function reviewRequest(req, res) {
    const requestId = Number(req.params.id);
    const { status: rawStatus, admin_note: rawAdminNote } = req.body ?? {};

    if (!Number.isInteger(requestId) || requestId <= 0) {
        return res.status(400).json({ error: "Invalid requestId" });
    }
    if (typeof rawStatus !== "string") {
        return res.status(400).json({ error: "Invalid status" });
    }

    const status = rawStatus.trim().toUpperCase();
    if (status !== "APPROVED" && status !== "REJECTED") {
        return res.status(400).json({ error: "Invalid status" });
    }

    if (rawAdminNote !== undefined && rawAdminNote !== null && typeof rawAdminNote !== "string") {
        return res.status(400).json({ error: "admin_note must be a string" });
    }
    const adminNote = typeof rawAdminNote === "string" ? rawAdminNote.trim() : null;

    let client;
    try {
        client = await pool.connect();
        await client.query("BEGIN");
        const findResult = await client.query(
            `SELECT * FROM organizer_requests WHERE id = $1 FOR UPDATE`,
            [requestId]
        );

        if (findResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "No request found" });
        }

        const myRequest = findResult.rows[0];
        if (myRequest.status !== "PENDING") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Request isn't pending" });
        }

        const updateResult = await client.query(
            `UPDATE organizer_requests SET status = $1, admin_note = $2, reviewed_by = $3, reviewed_at = NOW() WHERE id = $4 RETURNING *`,
            [status, adminNote, req.user.userId, requestId]
        );

        if (status === "APPROVED") {
            await client.query(
                `UPDATE users SET role = 'ORGANIZER' WHERE id = $1 AND role = 'USER'`,
                [updateResult.rows[0].user_id]
            );
        }

        await client.query("COMMIT");
        return res
            .status(200)
            .json({ message: "Your request has been processed", request: updateResult.rows[0] });
    } catch (err) {
        console.error(err);
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        if (client) {
            client.release();
        }
    }
}