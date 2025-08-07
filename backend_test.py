import requests
import sys
import uuid
from datetime import datetime

class KoreFunAPITester:
    def __init__(self, base_url="https://a3a1f627-86ba-4683-a807-8a0296d26699.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else self.api_url
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {response_data}")
                    return True, response_data
                except:
                    print(f"   Response: {response.text}")
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test the basic health endpoint"""
        success, response = self.run_test(
            "Health Check",
            "GET",
            "",
            200
        )
        if success and response.get('message') == 'KoreFun API ready':
            print("   ✅ Health check message correct")
            return True
        elif success:
            print("   ⚠️  Health check returned unexpected message")
            return False
        return False

    def test_get_initial_progress(self, user_id):
        """Test getting initial progress for a new user"""
        success, response = self.run_test(
            "Get Initial Progress",
            "GET",
            f"progress/{user_id}",
            200
        )
        if success:
            expected_fields = ['user_id', 'total_xp', 'total_stars', 'badges', 'streak_days']
            for field in expected_fields:
                if field not in response:
                    print(f"   ⚠️  Missing field: {field}")
                    return False
            
            if (response['total_xp'] == 0 and 
                response['total_stars'] == 0 and 
                response['badges'] == [] and
                response['user_id'] == user_id):
                print("   ✅ Initial progress values correct")
                return True, response
            else:
                print("   ⚠️  Initial progress values incorrect")
                return False, response
        return False, {}

    def test_award_progress_basic(self, user_id):
        """Test awarding basic progress"""
        success, response = self.run_test(
            "Award Progress - Basic",
            "POST",
            "progress/award",
            200,
            data={
                "user_id": user_id,
                "xp_delta": 10,
                "stars": 1,
                "lesson_key": "greetings_intro"
            }
        )
        if success:
            if (response['total_xp'] == 10 and 
                response['total_stars'] == 1 and
                response['user_id'] == user_id):
                print("   ✅ Basic progress award correct")
                return True, response
            else:
                print(f"   ⚠️  Progress values incorrect: XP={response.get('total_xp')}, Stars={response.get('total_stars')}")
                return False, response
        return False, {}

    def test_award_progress_with_badge(self, user_id):
        """Test awarding progress with badge"""
        success, response = self.run_test(
            "Award Progress - With Badge",
            "POST",
            "progress/award",
            200,
            data={
                "user_id": user_id,
                "xp_delta": 50,
                "stars": 2,
                "badge": "Perfect Speaker"
            }
        )
        if success:
            if (response['total_xp'] == 60 and  # 10 + 50
                response['total_stars'] == 3 and  # 1 + 2
                "Perfect Speaker" in response['badges'] and
                len(response['badges']) == 1):
                print("   ✅ Badge award correct")
                return True, response
            else:
                print(f"   ⚠️  Badge award incorrect: XP={response.get('total_xp')}, Stars={response.get('total_stars')}, Badges={response.get('badges')}")
                return False, response
        return False, {}

    def test_duplicate_badge(self, user_id):
        """Test that duplicate badges are not added"""
        success, response = self.run_test(
            "Award Progress - Duplicate Badge",
            "POST",
            "progress/award",
            200,
            data={
                "user_id": user_id,
                "xp_delta": 25,
                "stars": 1,
                "badge": "Perfect Speaker"  # Same badge again
            }
        )
        if success:
            if (response['total_xp'] == 85 and  # 60 + 25
                response['total_stars'] == 4 and  # 3 + 1
                "Perfect Speaker" in response['badges'] and
                len(response['badges']) == 1):  # Should still be only 1 badge
                print("   ✅ Duplicate badge handling correct")
                return True, response
            else:
                print(f"   ⚠️  Duplicate badge handling incorrect: Badges={response.get('badges')}")
                return False, response
        return False, {}

    def test_final_progress_check(self, user_id):
        """Final check of user progress"""
        success, response = self.run_test(
            "Final Progress Check",
            "GET",
            f"progress/{user_id}",
            200
        )
        if success:
            print(f"   Final state: XP={response.get('total_xp')}, Stars={response.get('total_stars')}, Badges={response.get('badges')}")
            return True, response
        return False, {}

def main():
    print("🚀 Starting KoreFun API Tests")
    print("=" * 50)
    
    # Setup
    tester = KoreFunAPITester()
    test_user_id = str(uuid.uuid4())
    print(f"Using test user ID: {test_user_id}")

    # Test sequence
    tests = [
        ("Health Check", lambda: tester.test_health_check()),
        ("Initial Progress", lambda: tester.test_get_initial_progress(test_user_id)),
        ("Basic Progress Award", lambda: tester.test_award_progress_basic(test_user_id)),
        ("Progress Award with Badge", lambda: tester.test_award_progress_with_badge(test_user_id)),
        ("Duplicate Badge Test", lambda: tester.test_duplicate_badge(test_user_id)),
        ("Final Progress Check", lambda: tester.test_final_progress_check(test_user_id)),
    ]

    # Run all tests
    for test_name, test_func in tests:
        try:
            result = test_func()
            if not result:
                print(f"❌ {test_name} failed - stopping tests")
                break
        except Exception as e:
            print(f"❌ {test_name} crashed: {str(e)}")
            break

    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All backend tests passed!")
        return 0
    else:
        print("⚠️  Some backend tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())