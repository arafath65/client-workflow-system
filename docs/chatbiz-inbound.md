# ChatBiz → A&I Global Follow-up

Inbound only. Proposed live endpoint: POST https://app.aiglobal.com.lk/api/integrations/chatbiz/enquiries.

Send JSON with the agreed fields: enquiry_id, optional conversation_id and customer_name, whatsapp_number (international format), service, and channel equal to whatsapp. Include X-Chatbiz-Secret on every request. Use the same enquiry_id on retries. Never send private documents, payment details, login credentials or full chat history. Sample fields should be fake until the live joint test is approved.

On success (including duplicate deliveries) the app returns HTTP 200, {"success":true}. The transaction saves one New Enquiry (source WhatsApp message), the receipt, and a standard audit entry under the disabled, role-free integration account. No client, job file, quote, invoice, or outbound WhatsApp message is created. If it cannot commit, it returns 503; ChatBiz retries the same ID under its own policy. For failed handoffs, use the ChatBiz inbox/email and resend with the original ID if available.

Deploy only after an approved database backup and migration, a verified unused or correctly configured integration.chatbiz account, and a dedicated random 32+ character base64url secret. Supply the secret to the Workflow container as CHATBIZ_WEBHOOK_SECRET, outside source control, and transfer it separately through an approved secure private channel. Leave this variable unset to disable the integration. Do not put the secret in the URL, shell output, screenshots or sample payload. Never run a live test on a real customer without approval.
