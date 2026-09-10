import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add threshold slider in sidebar
target_slider = """        index=0,
        label_visibility="collapsed",
    )"""

replacement_slider = """        index=0,
        label_visibility="collapsed",
    )
    
    st.markdown('<p class="sidebar-section" style="margin-top: 15px;">Decision Threshold (%)</p>', unsafe_allow_html=True)
    
    threshold_val = st.slider(
        "threshold", 
        min_value=1, 
        max_value=99, 
        value=50, 
        step=1, 
        label_visibility="collapsed"
    )
    
    st.session_state.threshold = threshold_val / 100.0"""

if target_slider in content:
    content = content.replace(target_slider, replacement_slider, 1)

# 2. Update logic where 0.5 is used to use threshold
# Search for probability logic
content = content.replace("ai_prob > 0.5:", "ai_prob >= st.session_state.get('threshold', 0.5):")
content = content.replace("ai_prob >= 0.5:", "ai_prob >= st.session_state.get('threshold', 0.5):")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Threshold slider implemented.")
