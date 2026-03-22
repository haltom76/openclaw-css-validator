#!/bin/bash

# Test 1: Valid spec - should pass
echo "=== Test 1: Valid CSS Spec (Should PASS) ==="
mcporter call css-validator.validate-css-specs --args '{
  "html": "<div class=\"card\"><h2>Title</h2><p>Content</p></div>",
  "spec": {
    ".card": {
      "font-size": "16px"
    },
    ".card h2": {
      "font-size": "2em"
    },
    ".card p": {
      "font-size": "1em"
    }
  }
}'

echo ""
echo "=== Test 2: Invalid spec - should fail ==="
# Test 2: Invalid spec - should catch the violation
mcporter call css-validator.validate-css-specs --args '{
  "html": "<div class=\"button\">Click me</div>",
  "spec": {
    ".button": {
      "font-weight": "bold",
      "color": "#FFFFFF",
      "background-color": "#FF0000"
    }
  }
}'

echo ""
echo "=== Test 3: Compare two renders ==="
# Test 3: Compare elements
mcporter call css-validator.compare-elements --args '{
  "html1": "<button class=\"btn\">Click</button>",
  "html2": "<button class=\"btn\">Click</button>",
  "selectors": [".btn"]
}'

echo ""
echo "All tests complete!"
