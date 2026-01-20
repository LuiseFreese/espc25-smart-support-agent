"""
Hierarchical ticket classifier using vector similarity against taxonomy embeddings.
"""

import json
import numpy as np
from pathlib import Path
from typing import Dict, List, Tuple

class HierarchicalClassifier:
    """Classifies tickets using embedding similarity against a taxonomy index."""
    
    def __init__(self, index_path: str = None):
        """Load the taxonomy index from disk."""
        if index_path is None:
            index_path = Path(__file__).parent / "taxonomy_index.json"
        
        with open(index_path, 'r', encoding='utf-8') as f:
            self.index = json.load(f)
        
        # Pre-compute numpy arrays for fast similarity
        self.embeddings = np.array([item['embedding'] for item in self.index])
        self.categories = [(item['mainCategory'], item['subCategory']) for item in self.index]
    
    def cosine_similarity(self, vec1: List[float], vec2: np.ndarray) -> np.ndarray:
        """Compute cosine similarity between a vector and matrix of vectors."""
        vec1 = np.array(vec1)
        # Normalize
        vec1_norm = vec1 / np.linalg.norm(vec1)
        vec2_norm = vec2 / np.linalg.norm(vec2, axis=1, keepdims=True)
        # Dot product
        return np.dot(vec2_norm, vec1_norm)
    
    def classify(self, text_embedding: List[float], top_k: int = 1) -> List[Dict]:
        """
        Classify text based on embedding similarity.
        
        Args:
            text_embedding: The embedding vector of the text to classify
            top_k: Return top K matches
        
        Returns:
            List of dicts with mainCategory, subCategory, confidence
        """
        # Compute similarities
        similarities = self.cosine_similarity(text_embedding, self.embeddings)
        
        # Get top K indices
        top_indices = np.argsort(similarities)[-top_k:][::-1]
        
        # Build results
        results = []
        for idx in top_indices:
            main_cat, sub_cat = self.categories[idx]
            confidence = float(similarities[idx])
            
            results.append({
                "mainCategory": main_cat,
                "subCategory": sub_cat,
                "confidence": confidence
            })
        
        return results
