#!/usr/bin/env python
"""
PART A - Briefing Report Generator - Integration Tests
Run this script to verify all 4 endpoints work correctly
"""

import httpx
import json
import sys

def test_endpoints():
    base_url = "http://127.0.0.1:8000"
    
    print("=" * 80)
    print("PART A - Briefing Report Generator - Comprehensive Test Suite")
    print("=" * 80)
    
    # Test 1: Create briefing
    print("\n[1/7] POST /briefings - Create Briefing")
    print("-" * 80)
    
    payload = {
        "companyName": "TechCorp Inc",
        "ticker": "tech",
        "sector": "Technology",
        "analystName": "Jane Doe",
        "summary": "Strong fundamentals with excellent growth prospects and solid market positioning.",
        "recommendation": "Strong Buy - Excellent growth prospects with solid fundamentals and market leadership",
        "keyPoints": ["Revenue grew 18% year-over-year", "Management raised full-year guidance"],
        "risks": ["Top two customers account for 41% of revenue"],
        "metrics": [
            {"name": "Revenue Growth", "value": "18%"},
            {"name": "Operating Margin", "value": "22.4%"}
        ]
    }
    
    try:
        response = httpx.post(f"{base_url}/briefings", json=payload, timeout=5)
        if response.status_code != 201:
            print(f"❌ FAILED: Expected 201, got {response.status_code}")
            print(response.text)
            return False
        
        data = response.json()
        briefing_id = data["id"]
        assert data["company_name"] == "TechCorp Inc"
        assert data["ticker"] == "TECH"  # Should be uppercased
        assert len(data["key_points"]) == 2
        assert len(data["risks"]) == 1
        assert len(data["metrics"]) == 2
        print(f"✅ PASSED: Created briefing #{briefing_id}")
        print(f"   - Company: {data['company_name']} ({data['ticker']})")
        print(f"   - Key Points: {len(data['key_points'])}, Risks: {len(data['risks'])}, Metrics: {len(data['metrics'])}")
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 2: Retrieve briefing
    print("\n[2/7] GET /briefings/{id} - Retrieve Briefing")
    print("-" * 80)
    
    try:
        response = httpx.get(f"{base_url}/briefings/{briefing_id}", timeout=5)
        if response.status_code != 200:
            print(f"❌ FAILED: Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        assert data["id"] == briefing_id
        assert data["ticker"] == "TECH"
        print(f"✅ PASSED: Retrieved briefing #{briefing_id}")
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 3: Generate report
    print("\n[3/7] POST /briefings/{id}/generate - Generate Report")
    print("-" * 80)
    
    try:
        response = httpx.post(f"{base_url}/briefings/{briefing_id}/generate", timeout=5)
        if response.status_code != 200:
            print(f"❌ FAILED: Expected 200, got {response.status_code}")
            return False
        
        data = response.json()
        assert data["status"] == "generated"
        assert data["briefing_id"] == briefing_id
        assert "/html" in data["html_url"]
        print(f"✅ PASSED: Report marked as generated")
        print(f"   - HTML URL: {data['html_url']}")
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 4: Get HTML report
    print("\n[4/7] GET /briefings/{id}/html - Fetch HTML Report")
    print("-" * 80)
    
    try:
        response = httpx.get(f"{base_url}/briefings/{briefing_id}/html", timeout=5)
        if response.status_code != 200:
            print(f"❌ FAILED: Expected 200, got {response.status_code}")
            return False
        
        html = response.text
        
        # Verify all required sections
        checks = {
            "Title": "Briefing: TechCorp Inc (TECH)",
            "Company Info Header": "Company Information",
            "Executive Summary": "Executive Summary",
            "Key Points": "Key Points",
            "Revenue Growth": "Revenue grew 18%",
            "Risks": "Risks",
            "Top Customer Risk": "Top two customers",
            "Metrics Table": "<table>",
            "Revenue Growth Metric": "Revenue Growth",
            "Recommendation": "Recommendation",
            "Strong Buy": "Strong Buy",
            "Generated Timestamp": "Report generated:",
            "CSS Styling": "font-family",
        }
        
        all_passed = True
        for name, text in checks.items():
            if text in html:
                print(f"   ✅ {name}")
            else:
                print(f"   ❌ {name} - NOT FOUND")
                all_passed = False
        
        if all_passed:
            print(f"✅ PASSED: HTML report contains all required sections")
        else:
            print(f"❌ FAILED: Some sections missing")
            return False
            
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 5: Error - HTML before generating
    print("\n[5/7] Error Handling - Get HTML before generating")
    print("-" * 80)
    
    try:
        # Create new briefing without generating
        payload2 = {
            "companyName": "TestCorp",
            "ticker": "test",
            "analystName": "John",
            "summary": "This is a summary that is long enough to meet minimum length requirements.",
            "recommendation": "Hold with this long enough recommendation text.",
            "keyPoints": ["Point 1", "Point 2"],
            "risks": ["Risk 1"]
        }
        response = httpx.post(f"{base_url}/briefings", json=payload2, timeout=5)
        test_id = response.json()["id"]
        
        # Try to get HTML without generating
        response = httpx.get(f"{base_url}/briefings/{test_id}/html", timeout=5)
        if response.status_code == 400:
            error = response.json()["detail"]
            if "not generated yet" in error.lower():
                print(f"✅ PASSED: Got expected 400 error")
                print(f"   - Message: {error}")
            else:
                print(f"❌ FAILED: Got 400 but wrong message")
                return False
        else:
            print(f"❌ FAILED: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 6: Error - Non-existent briefing
    print("\n[6/7] Error Handling - Non-existent briefing")
    print("-" * 80)
    
    try:
        response = httpx.get(f"{base_url}/briefings/999999/html", timeout=5)
        if response.status_code == 404:
            print(f"✅ PASSED: Got expected 404 error")
        else:
            print(f"❌ FAILED: Expected 404, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    # Test 7: Validation
    print("\n[7/7] Input Validation")
    print("-" * 80)
    
    try:
        invalid = {"companyName": "Test"}
        response = httpx.post(f"{base_url}/briefings", json=invalid, timeout=5)
        if response.status_code == 422:
            errors = response.json()["detail"]
            print(f"✅ PASSED: Got expected 422 validation error")
            print(f"   - {len(errors)} validation issue(s)")
        else:
            print(f"❌ FAILED: Expected 422, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAILED: {e}")
        return False
    
    print("\n" + "=" * 80)
    print("✅ ALL 7 TESTS PASSED - PART A IS COMPLETE AND VERIFIED")
    print("=" * 80)
    return True

if __name__ == "__main__":
    success = test_endpoints()
    sys.exit(0 if success else 1)
