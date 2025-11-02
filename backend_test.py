import requests
import sys
import json
from datetime import datetime
from pathlib import Path

class IPASAPITester:
    def __init__(self, base_url="https://dataviz-prophet.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASSED" if success else "❌ FAILED"
        print(f"{status} - {name}")
        if details:
            print(f"   Details: {details}")

    def test_root_endpoint(self):
        """Test API root endpoint"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            if success:
                data = response.json()
                details += f", Message: {data.get('message', 'N/A')}"
            self.log_test("API Root Endpoint", success, details)
            return success
        except Exception as e:
            self.log_test("API Root Endpoint", False, f"Error: {str(e)}")
            return False

    def test_file_upload_and_analysis(self):
        """Test CSV file upload and analysis"""
        try:
            # Read test CSV file
            csv_path = "/tmp/test_sales.csv"
            if not Path(csv_path).exists():
                self.log_test("CSV File Upload", False, "Test CSV file not found")
                return False, None

            with open(csv_path, 'rb') as f:
                files = {'file': ('test_sales.csv', f, 'text/csv')}
                
                print("   Uploading CSV file for analysis...")
                response = requests.post(
                    f"{self.api_url}/upload", 
                    files=files, 
                    timeout=60  # Increased timeout for AI processing
                )
                
                success = response.status_code == 200
                if success:
                    data = response.json()
                    analysis_id = data.get('id')
                    details = f"Analysis ID: {analysis_id}, Filename: {data.get('filename')}"
                    self.log_test("CSV File Upload & Analysis", success, details)
                    return success, analysis_id
                else:
                    error_detail = response.text if response.text else f"Status: {response.status_code}"
                    self.log_test("CSV File Upload & Analysis", success, f"Error: {error_detail}")
                    return success, None
                    
        except Exception as e:
            self.log_test("CSV File Upload & Analysis", False, f"Error: {str(e)}")
            return False, None

    def test_get_analysis(self, analysis_id):
        """Test retrieving specific analysis"""
        if not analysis_id:
            self.log_test("Get Analysis by ID", False, "No analysis ID provided")
            return False, None
            
        try:
            response = requests.get(f"{self.api_url}/analysis/{analysis_id}", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                # Validate required fields
                required_fields = ['id', 'filename', 'summary_stats', 'visualizations', 'insights', 'recommendations']
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    details = f"Missing fields: {missing_fields}"
                    success = False
                else:
                    details = f"All required fields present. Visualizations: {len(data.get('visualizations', []))}"
                
                self.log_test("Get Analysis by ID", success, details)
                return success, data
            else:
                self.log_test("Get Analysis by ID", success, f"Status: {response.status_code}")
                return success, None
                
        except Exception as e:
            self.log_test("Get Analysis by ID", False, f"Error: {str(e)}")
            return False, None

    def test_get_analyses_list(self):
        """Test getting list of all analyses"""
        try:
            response = requests.get(f"{self.api_url}/analyses", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                details = f"Found {len(data)} analyses"
                self.log_test("Get Analyses List", success, details)
                return success, data
            else:
                self.log_test("Get Analyses List", success, f"Status: {response.status_code}")
                return success, None
                
        except Exception as e:
            self.log_test("Get Analyses List", False, f"Error: {str(e)}")
            return False, None

    def validate_analysis_content(self, analysis_data):
        """Validate the content of analysis response"""
        if not analysis_data:
            self.log_test("Analysis Content Validation", False, "No analysis data provided")
            return False
            
        try:
            # Check summary statistics
            summary_stats = analysis_data.get('summary_stats', {})
            has_stats = len(summary_stats) > 0
            
            # Check visualizations
            visualizations = analysis_data.get('visualizations', [])
            has_viz = len(visualizations) > 0
            
            # Check ML results
            ml_results = analysis_data.get('ml_results')
            has_ml = ml_results is not None
            
            # Check insights and recommendations
            insights = analysis_data.get('insights', '')
            recommendations = analysis_data.get('recommendations', [])
            has_insights = len(insights) > 0 and len(recommendations) > 0
            
            all_valid = has_stats and has_viz and has_ml and has_insights
            
            details = f"Stats: {has_stats}, Viz: {has_viz} ({len(visualizations)}), ML: {has_ml}, Insights: {has_insights}"
            self.log_test("Analysis Content Validation", all_valid, details)
            
            return all_valid
            
        except Exception as e:
            self.log_test("Analysis Content Validation", False, f"Error: {str(e)}")
            return False

    def run_all_tests(self):
        """Run comprehensive API tests"""
        print("🚀 Starting IPAS Backend API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)
        
        # Test 1: Root endpoint
        if not self.test_root_endpoint():
            print("❌ Root endpoint failed - stopping tests")
            return self.get_summary()
        
        # Test 2: File upload and analysis
        upload_success, analysis_id = self.test_file_upload_and_analysis()
        if not upload_success:
            print("❌ File upload failed - stopping tests")
            return self.get_summary()
        
        # Test 3: Get specific analysis
        get_success, analysis_data = self.test_get_analysis(analysis_id)
        if not get_success:
            print("❌ Get analysis failed")
        else:
            # Test 4: Validate analysis content
            self.validate_analysis_content(analysis_data)
        
        # Test 5: Get analyses list
        self.test_get_analyses_list()
        
        return self.get_summary()

    def get_summary(self):
        """Get test summary"""
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
        else:
            print("⚠️  Some tests failed")
            
        return {
            "total_tests": self.tests_run,
            "passed_tests": self.tests_passed,
            "success_rate": (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0,
            "test_results": self.test_results
        }

def main():
    tester = IPASAPITester()
    summary = tester.run_all_tests()
    
    # Save results to file
    results_file = "/app/backend_test_results.json"
    with open(results_file, 'w') as f:
        json.dump(summary, f, indent=2)
    
    print(f"\n📄 Results saved to: {results_file}")
    
    # Return appropriate exit code
    return 0 if summary["success_rate"] == 100 else 1

if __name__ == "__main__":
    sys.exit(main())