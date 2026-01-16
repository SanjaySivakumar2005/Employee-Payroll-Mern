#!/bin/bash

# Employee API Test Script
# Make sure the backend server is running on http://localhost:5000
# and you have an admin JWT token

BASE_URL="http://localhost:5001/api"
ADMIN_TOKEN=""

echo "=== Employee API Testing Script ==="
echo

# Function to register admin and get token
register_admin() {
    echo "1. Registering admin user..."
    response=$(curl -s -X POST "$BASE_URL/v1/auth/register" \
        -H "Content-Type: application/json" \
        -d '{
            "username": "admin",
            "email": "admin@payroll.com",
            "password": "admin123",
            "role": "admin"
        }')
    echo "Response: $response"
    echo
}

# Function to login and get token
login_admin() {
    echo "2. Logging in as admin..."
    response=$(curl -s -X POST "$BASE_URL/v1/auth/login" \
        -H "Content-Type: application/json" \
        -d '{
            "email": "admin@payroll.com",
            "password": "admin123"
        }')
    echo "Response: $response"
    
    # Extract token from response
    ADMIN_TOKEN=$(echo $response | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    echo "Token extracted: ${ADMIN_TOKEN:0:50}..."
    echo
}

# Function to create employee
create_employee() {
    echo "3. Creating employee..."
    response=$(curl -s -X POST "$BASE_URL/employees" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $ADMIN_TOKEN" \
        -d '{
            "firstName": "John",
            "lastName": "Doe",
            "email": "john@company.com",
            "department": "Engineering",
            "designation": "Software Engineer",
            "baseSalary": 75000,
            "allowances": {
                "housing": 5000,
                "transportation": 2000,
                "meal": 1000
            },
            "deductions": {
                "tax": 15000,
                "insurance": 3000
            },
            "joinDate": "2023-01-15",
            "phone": "+1234567890",
            "dateOfBirth": "1990-05-20",
            "gender": "male"
        }')
    echo "Response: $response"
    echo
    
    # Extract employee ID for later tests
    EMPLOYEE_ID=$(echo $response | grep -o '"_id":"[^"]*"' | cut -d'"' -f4)
    echo "Employee ID: $EMPLOYEE_ID"
    echo
}

# Function to get all employees
get_all_employees() {
    echo "4. Getting all employees..."
    response=$(curl -s -X GET "$BASE_URL/employees" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to get employee by ID
get_employee_by_id() {
    if [ -z "$EMPLOYEE_ID" ]; then
        echo "No employee ID available. Skipping get employee by ID test."
        return
    fi
    
    echo "5. Getting employee by ID: $EMPLOYEE_ID"
    response=$(curl -s -X GET "$BASE_URL/employees/$EMPLOYEE_ID" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to update employee
update_employee() {
    if [ -z "$EMPLOYEE_ID" ]; then
        echo "No employee ID available. Skipping update employee test."
        return
    fi
    
    echo "6. Updating employee..."
    response=$(curl -s -X PATCH "$BASE_URL/employees/$EMPLOYEE_ID" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $ADMIN_TOKEN" \
        -d '{
            "designation": "Senior Software Engineer",
            "baseSalary": 85000
        }')
    echo "Response: $response"
    echo
}

# Function to get employees by department
get_employees_by_department() {
    echo "7. Getting employees by department (Engineering)..."
    response=$(curl -s -X GET "$BASE_URL/employees/department/Engineering" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to get department statistics
get_department_stats() {
    echo "8. Getting department statistics..."
    response=$(curl -s -X GET "$BASE_URL/employees/stats/department" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to get dashboard statistics
get_dashboard_stats() {
    echo "9. Getting dashboard statistics..."
    response=$(curl -s -X GET "$BASE_URL/employees/dashboard/stats" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to test pagination
test_pagination() {
    echo "10. Testing pagination (page=1, limit=5)..."
    response=$(curl -s -X GET "$BASE_URL/employees?page=1&limit=5" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to test filtering
test_filtering() {
    echo "11. Testing filtering by department..."
    response=$(curl -s -X GET "$BASE_URL/employees?department=Engineering" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to delete employee
delete_employee() {
    if [ -z "$EMPLOYEE_ID" ]; then
        echo "No employee ID available. Skipping delete employee test."
        return
    fi
    
    echo "12. Deleting employee..."
    response=$(curl -s -X DELETE "$BASE_URL/employees/$EMPLOYEE_ID" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Function to test unauthorized access
test_unauthorized() {
    echo "13. Testing unauthorized access (no token)..."
    response=$(curl -s -X GET "$BASE_URL/employees")
    echo "Response: $response"
    echo
}

# Function to test invalid employee ID
test_invalid_id() {
    echo "14. Testing invalid employee ID..."
    response=$(curl -s -X GET "$BASE_URL/employees/507f1f77bcf86cd799439011" \
        -H "Authorization: Bearer $ADMIN_TOKEN")
    echo "Response: $response"
    echo
}

# Main execution
echo "Starting Employee API tests..."
echo

register_admin
login_admin
create_employee
get_all_employees
get_employee_by_id
update_employee
get_employees_by_department
get_department_stats
get_dashboard_stats
test_pagination
test_filtering
delete_employee
test_unauthorized
test_invalid_id

echo "=== Employee API Testing Complete ==="
