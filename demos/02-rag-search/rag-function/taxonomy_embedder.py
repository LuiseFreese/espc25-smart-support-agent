"""
Generate embeddings for the IT ticket taxonomy.
This script reads taxonomy.json and creates an index of embeddings for vector similarity search.
"""

import json
import os
from pathlib import Path
from openai import AzureOpenAI
from azure.identity import DefaultAzureCredential
from azure.core.credentials import AzureKeyCredential

def get_openai_client():
    """Initialize Azure OpenAI client with Managed Identity or API key."""
    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
    api_key = os.getenv("AZURE_OPENAI_API_KEY")

    if api_key:
        return AzureOpenAI(
            api_key=api_key,
            api_version="2024-08-01-preview",
            azure_endpoint=endpoint
        )
    else:
        # Use Managed Identity
        credential = DefaultAzureCredential()
        token_provider = lambda: credential.get_token("https://cognitiveservices.azure.com/.default").token
        return AzureOpenAI(
            azure_ad_token_provider=token_provider,
            api_version="2024-08-01-preview",
            azure_endpoint=endpoint
        )

def embed_text(client, text):
    """Generate embedding for a text string."""
    response = client.embeddings.create(
        model="text-embedding-3-large",
        input=text
    )
    return response.data[0].embedding

def get_enriched_text(main_category, sub_category):
    """
    Generate enriched descriptive text for better embedding quality.
    Adds common user phrases and context to boost similarity scores to 80%+.
    """
    # COMPREHENSIVE enrichment map - ALL 15 categories, 125 subcategories
    enrichment_map = {
        "Access": {
            "Password Reset": "password reset, forgot password, can't login, reset my password, password expired, locked out",
            "Account Lockout": "account locked, too many attempts, locked out, cannot access account, locked after failed login",
            "Multi-Factor Authentication": "MFA, 2FA, authentication app, verification code, authenticator, cannot authenticate",
            "Single Sign-On": "SSO, single sign-on, portal login, federated login, SSO not working",
            "Group Permissions": "group access, permissions, folder access, shared drive, access denied to folder",
            "Role Assignment": "admin rights, role, permissions, elevated access, need admin privileges",
            "Access Request": "need access, request access, grant access, access to system, application access",
            "Account Provisioning": "create account, new user, provision account, onboarding, new employee account",
            "Account Deactivation": "disable account, remove access, offboarding, deactivate, employee leaving"
        },
        "Network": {
            "VPN": "VPN, virtual private network, VPN disconnects, VPN keeps dropping, cannot connect VPN, VPN not working",
            "WiFi Connectivity": "WiFi, wireless, cannot connect WiFi, WiFi network not found, WiFi disconnects",
            "LAN Connectivity": "ethernet, wired network, network cable, LAN, no network connection",
            "Firewall Block": "blocked, firewall, cannot access website, site blocked, firewall blocking",
            "Proxy Issues": "proxy, proxy settings, proxy error, internet not working, proxy connection failed",
            "DNS Resolution": "DNS, cannot resolve, domain not found, DNS error, website won't load",
            "Network Slowness": "slow internet, network slow, poor connection, slow network, bandwidth",
            "IP Addressing": "IP address, DHCP, no internet connection, IP conflict, cannot get IP",
            "Remote Access": "remote access, work from home, cannot access files remotely, remote connection failed"
        },
        "Email & Calendar": {
            "Mailbox Access": "cannot access mailbox, Outlook not loading, email not working, mailbox login",
            "Message Delivery Failure": "email not sending, delivery failed, bounce back, message not delivered",
            "Sync Issues": "email not syncing, Outlook sync, emails not updating, sync error",
            "Shared Mailbox Access": "shared mailbox, cannot access shared inbox, shared email",
            "Calendar Sharing": "calendar sharing, share calendar, cannot see calendar, calendar permissions",
            "Meeting Scheduling": "schedule meeting, calendar invite, cannot create meeting, meeting request",
            "Distribution Lists": "distribution list, group email, mailing list, DL",
            "Quota Exceeded": "mailbox full, quota exceeded, cannot send email, storage limit",
            "Spam & Phishing": "spam, junk mail, phishing, suspicious email, malicious email"
        },
        "Identity": {
            "Entra ID Login": "Entra ID, Microsoft Entra, AAD login, cannot login Azure, Active Directory login, Azure sign in, Entra authentication",
            "Conditional Access": "conditional access, access blocked, policy blocking login, CA policy",
            "Device Compliance": "device not compliant, compliance check, device registration",
            "Security Questions": "security questions, challenge questions, identity verification questions",
            "Identity Verification": "verify identity, identity check, authentication verification",
            "Expired Credentials": "credentials expired, password expired, account expired",
            "SSPR Registration": "self-service password reset, SSPR, register for password reset",
            "Account Recovery": "account recovery, recover account, restore access, locked account"
        },
        "Hardware": {
            "Laptop Issues": "laptop, notebook, laptop not working, battery, charging, laptop won't start",
            "Desktop Issues": "desktop, PC, tower, workstation, won't turn on, computer not booting",
            "Monitor Setup": "monitor, display, screen, dual monitors, external display, monitor not working",
            "Docking Station": "dock, docking station, USB hub, not charging, dock not working",
            "Keyboard & Mouse": "keyboard, mouse, typing, wireless keyboard, mouse not working, keyboard not responding",
            "Printers": "printer, printing, print job, cannot print, printer offline, printer not working",
            "Scanners": "scanner, scanning, scan document, cannot scan, scanner not working",
            "Mobile Devices": "iPhone, Android, smartphone, tablet, mobile phone, phone not working",
            "Hardware Replacement": "broken, damaged, replacement, new hardware needed, hardware failed"
        },
        "Software": {
            "Installation Request": "install software, need software installed, software installation, install application",
            "Licensing Issues": "license, software license, activation, license key, license expired",
            "Application Crashes": "application crash, program crash, app not responding, freezing, crashing",
            "Updates & Patching": "software update, patch, update failed, Windows update, application update",
            "Performance Issues": "slow application, performance, sluggish, program slow, app lagging",
            "Configuration Problems": "configuration, settings, cannot configure, setup, configuration error",
            "Unsupported Software": "unsupported software, not approved, unauthorized software",
            "Feature Requests": "feature request, new feature, enhancement, improvement request",
            "Uninstallation": "uninstall, remove software, delete application, software removal"
        },
        "Microsoft Teams": {
            "Meeting Audio": "Teams audio, cannot hear, microphone, no sound in meeting, audio not working, mic not working",
            "Meeting Video": "Teams camera, video not working, cannot see, webcam, video freezing, camera not working",
            "Chat Access": "Teams chat, cannot send message, chat not loading, messaging error",
            "Teams Login": "Teams login, cannot sign in Teams, Teams not working, Teams won't start",
            "Channel Permissions": "channel access, private channel, cannot see channel, channel permissions",
            "File Sharing": "share file in Teams, upload file, Teams files, cannot attach, file upload failed",
            "Notifications": "Teams notifications, alerts, not receiving notifications, notification settings",
            "Status Presence": "status, presence, showing offline, busy status, availability",
            "Bots & Apps": "Teams bot, Teams app, integration, bot not responding, app in Teams"
        },
        "SharePoint & OneDrive": {
            "SharePoint Access": "SharePoint access, cannot access SharePoint, SharePoint login, site access",
            "File Sync": "file sync, OneDrive sync, cannot sync files, sync error, files not syncing",
            "Permission Issues": "permissions, access denied, cannot access file, permission denied",
            "Site Creation": "create site, new SharePoint site, site creation, new team site",
            "OneDrive Storage": "OneDrive storage, storage limit, OneDrive full, increase storage",
            "Version Conflicts": "version conflict, file conflict, multiple versions, sync conflict",
            "Document Sharing": "share document, cannot share, sharing error, document permissions",
            "Metadata Issues": "metadata, properties, tags, document metadata",
            "Search Not Working": "SharePoint search, cannot find files, search not working, search error"
        },
        "Business Applications": {
            "SAP Access": "SAP access, SAP login, cannot access SAP, SAP production, SAP system",
            "SAP Errors": "SAP error, SAP transaction failed, SAP not working, SAP crash",
            "Dynamics Access": "Dynamics access, Dynamics login, CRM access, cannot access Dynamics",
            "Dynamics Data Issues": "Dynamics data, data not showing, missing data, Dynamics records",
            "CRM Login": "CRM login, cannot login CRM, CRM access, customer relationship management",
            "ERP Transactions": "ERP transaction, transaction failed, ERP error, enterprise resource planning",
            "Custom App Failure": "custom application, app not working, internal app, business app failed",
            "Browser Compatibility": "browser compatibility, browser not supported, Chrome, Edge, Firefox",
            "API Errors": "API error, integration error, API failed, web service error"
        },
        "Security": {
            "Phishing Reports": "phishing, phishing email, suspicious email, malicious link, report phishing",
            "Malware Detection": "malware, virus, malware warning, infected, antivirus, security threat",
            "Suspicious Activity": "suspicious activity, unusual activity, suspicious login, security alert",
            "Unauthorized Access": "unauthorized access, someone accessed account, hacked, security breach",
            "Security Alerts": "security alert, security warning, threat detected, security notification",
            "Data Loss Prevention": "DLP, data loss prevention, blocked by DLP, cannot send file",
            "Encryption Issues": "encryption, encrypted file, cannot open encrypted, decryption",
            "Security Policy Questions": "security policy, compliance, security requirements, policy question"
        },
        "Payments & Billing": {
            "Invoice Dispute": "invoice dispute, billing error, invoice incorrect, wrong charge",
            "Double Charge": "double charged, billed twice, duplicate charge, charged twice",
            "Refund Request": "refund, refund request, credit, reimbursement, money back",
            "Cost Center Questions": "cost center, budget, expense code, department code, billing code",
            "Subscription Billing": "subscription, subscription billing, recurring charge, monthly fee",
            "Payment Failure": "payment failed, payment error, payment not processed, credit card declined",
            "Invoice Copy": "invoice copy, need invoice, invoice request, billing statement",
            "Vendor Payment Issues": "vendor payment, vendor billing, supplier payment, payment to vendor"
        },
        "Device Management": {
            "Intune Enrollment": "Intune enrollment, enroll device, Intune registration, MDM enrollment",
            "Compliance Failure": "compliance failed, device not compliant, compliance check, policy violation",
            "App Deployment": "app deployment, deploy application, push app, install app remotely",
            "Configuration Policies": "configuration policy, device policy, management policy, settings policy",
            "Device Wipe": "device wipe, factory reset, remote wipe, erase device",
            "Company Portal Issues": "company portal, portal login, cannot access portal, portal not working",
            "Certificate Problems": "certificate, certificate error, certificate expired, cert issue",
            "Mobile Device Settings": "mobile device settings, phone settings, device configuration, mobile management"
        },
        "Printing & Scanning": {
            "Printer Offline": "printer offline, printer not responding, printer showing offline, printer unavailable",
            "Driver Installation": "printer driver, driver installation, install printer, printer setup",
            "Print Queue Issues": "print queue, stuck print job, print spooler, queue error",
            "Scanning Errors": "scanning error, cannot scan, scan failed, scanner not working",
            "Print Quality": "print quality, blurry print, faded print, printing lines, quality issue",
            "Network Printer Access": "network printer, shared printer, printer on network, cannot find printer",
            "Toner Requests": "toner, toner request, cartridge, ink, need toner",
            "Billing Codes": "print billing code, department code for printing, print accounting"
        },
        "Remote Work Setup": {
            "Home Office Setup": "home office, work from home setup, remote setup, home office equipment",
            "VPN Requirements": "VPN requirement, need VPN, VPN setup, VPN configuration",
            "Bandwidth Problems": "bandwidth, slow internet, poor connection, internet speed, low bandwidth",
            "Remote Desktop": "remote desktop, RDP, remote desktop connection, cannot connect remote desktop",
            "VDI Login": "VDI, virtual desktop, VDI login, virtual machine, Citrix",
            "Hardware Setup": "hardware setup, equipment setup, home office hardware, peripherals",
            "Audio & Video Setup": "audio video setup, webcam setup, headset, speaker setup, microphone setup",
            "WiFi Extenders": "WiFi extender, range extender, signal booster, WiFi repeater"
        },
        "Other": {
            "General Inquiry": "general inquiry, question, information, help, general question",
            "Not Categorized": "not categorized, unknown, other, miscellaneous, other issue",
            "Request for Information": "information request, need information, question about, inquiry",
            "Feedback": "feedback, suggestion, comment, complaint, improvement",
            "Unknown Issue": "unknown issue, not sure, don't know, unclear problem, help needed"
        }
    }

    # Get enrichment if available
    enrichment = ""
    if main_category in enrichment_map:
        if sub_category in enrichment_map[main_category]:
            enrichment = enrichment_map[main_category][sub_category]

    # Combine category, subcategory, and enrichment
    if enrichment:
        return f"{main_category}: {sub_category}. Common issues include: {enrichment}"
    else:
        return f"{main_category}: {sub_category}"

def build_taxonomy_index():
    """Read taxonomy.json and generate embeddings for all categories."""
    # Load taxonomy
    taxonomy_path = Path(__file__).parent.parent.parent.parent / "taxonomy.json"
    with open(taxonomy_path, 'r', encoding='utf-8') as f:
        taxonomy = json.load(f)

    # Initialize OpenAI client
    client = get_openai_client()

    # Build index
    index = []
    total = sum(len(cat['subCategories']) for cat in taxonomy)
    processed = 0

    print(f"Generating ENRICHED embeddings for {total} category pairs...")
    print("Using enhanced descriptions with common user phrases for 80%+ accuracy")

    for main_category in taxonomy:
        main_cat_name = main_category['mainCategory']

        for sub_cat_obj in main_category['subCategories']:
            # Handle both old format (string) and new format (dict with name + enrichments)
            if isinstance(sub_cat_obj, str):
                sub_category = sub_cat_obj
                text = get_enriched_text(main_cat_name, sub_category)
            else:
                # New format with enrichments
                sub_category = sub_cat_obj['name']
                enrichments = ', '.join(sub_cat_obj.get('enrichments', []))
                if enrichments:
                    text = f"{main_cat_name}: {sub_category}. Common issues include: {enrichments}"
                else:
                    text = f"{main_cat_name}: {sub_category}"

            # Generate embedding
            embedding = embed_text(client, text)

            # Store in index
            index.append({
                "mainCategory": main_cat_name,
                "subCategory": sub_category,
                "text": text,
                "embedding": embedding
            })

            processed += 1
            if processed % 10 == 0:
                print(f"  Progress: {processed}/{total}")

    print(f"✓ Generated {len(index)} ENRICHED embeddings")

    # Save index
    output_path = Path(__file__).parent / "taxonomy_index.json"
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(index, f, indent=2)

    print(f"✓ Saved taxonomy index to {output_path}")
    return index

if __name__ == "__main__":
    build_taxonomy_index()
