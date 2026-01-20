# Demo 09: Hierarchical Classification

**Achievement:** 83.7% Average Confidence with 3-Tier Hybrid Approach

## Overview

This demo showcases the hierarchical ticket classification system that automatically categorizes support tickets into 15 main categories and 125 subcategories with high accuracy.

## Architecture

**Three-Tier Hybrid Approach:**

1. **Keyword Triage (80% coverage, <1ms, free)**
   - Fast pattern matching for common issues
   - VPN, password, billing keywords
   
2. **Vector Similarity (60-70% base confidence)**
   - Enriched embeddings with common user phrases
   - Text-embedding-3-large (1536 dimensions)
   - Cosine similarity against taxonomy index
   
3. **LLM Validation (GPT-4o-mini boost)**
   - Validates classification quality
   - EXCELLENT/GOOD/FAIR/POOR ratings
   - Confidence multipliers: 1.5x/1.3x/1.1x/0.8x

## Performance

- **Average Confidence:** 83.7%
- **Success Rate:** 93% (14/15 scenarios above 60%)
- **Latency:** ~350ms (300ms embedding + 50ms LLM)
- **Cost:** $0.00015 per classification

## Taxonomy

- **15 Main Categories:** Access, Network, Email & Calendar, Identity, Hardware, Software, Microsoft Teams, SharePoint & OneDrive, Business Applications, Security, Payments & Billing, Device Management, Printing & Scanning, Remote Work Setup, Other
- **125 Subcategories:** See `taxonomy.json` in project root

## Features

- Real-time ticket classification
- Confidence scoring with visual indicators
- Alternative matches display (top 3)
- LLM validation quality feedback
- Main category + subcategory breakdown

## Technical Details

**Endpoint:** `https://func-rag-7egpzzovabxku.azurewebsites.net/api/hierarchical-classify`

**Auth:** Function-level (requires API key)

**Request:**
```json
{
  "text": "VPN keeps disconnecting every 5 minutes"
}
```

**Response:**
```json
{
  "mainCategory": "Network",
  "subCategory": "VPN",
  "confidence": 0.91,
  "validationQuality": "EXCELLENT",
  "baseConfidence": 0.67,
  "alternativeMatches": [
    {
      "mainCategory": "Remote Work Setup",
      "subCategory": "VPN Requirements",
      "confidence": 0.45
    }
  ]
}
```

## Files

- **Backend:** `demos/02-rag-search/rag-function/function_app.py` (hierarchical-classify endpoint)
- **Classifier:** `demos/02-rag-search/rag-function/hierarchical_classifier.py`
- **Taxonomy Index:** `demos/02-rag-search/rag-function/taxonomy_index.json` (384,877 lines)
- **Embedder:** `demos/02-rag-search/rag-function/taxonomy_embedder.py`

## How It Works

1. User enters ticket text (e.g., "Teams audio not working in meetings")
2. System generates embedding via Azure OpenAI (text-embedding-3-large)
3. Vector similarity search finds best match in taxonomy_index.json
4. GPT-4o-mini validates the classification quality
5. Confidence score adjusted based on validation (EXCELLENT → 1.5x boost)
6. Result displayed with category, subcategory, confidence, and alternatives

## Use Cases

- Automatic ticket routing
- Category suggestion for support agents
- Ticket analytics and reporting
- Training data for supervised ML models
- Quality assurance for manual classifications

## Limitations

- Requires Azure OpenAI (text-embedding-3-large + GPT-4o-mini)
- ~350ms latency (not suitable for real-time chat)
- May struggle with ambiguous tickets
- Confidence drops below 60% for edge cases

## Related Demos

- **Demo 01:** Keyword-based triage (simpler, faster)
- **Demo 02:** RAG search (knowledge retrieval)
- **Demo 04:** Production email automation (uses triage)

## Documentation

- [Technical Documentation](../../docs/HIERARCHICAL-CLASSIFICATION.md)
- [Deployment Summary](../../docs/HIERARCHICAL-CLASSIFICATION-SUMMARY.md)
- [Blog Post](../../blog/08-building-hierarchical-ticket-classification.md)
